"""Dashboard summary and PDF/Excel report export endpoints."""
from __future__ import annotations

import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.auth import get_current_user
from app.database import get_db
from app.models import Analysis, AuditLog, Beneficiary, User, Verification
from app.serializers import serialize_audit_log, serialize_beneficiary

router = APIRouter()


def _load_beneficiaries(db: Session):
    items = (
        db.query(Beneficiary)
        .options(
            joinedload(Beneficiary.analyses).joinedload(Analysis.explanations),
            joinedload(Beneficiary.verifications).joinedload(Verification.officer),
        )
        .all()
    )
    return [serialize_beneficiary(b) for b in items]


@router.get("/dashboard/summary")
def dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    beneficiaries = _load_beneficiaries(db)
    total = len(beneficiaries)

    priority_counts = {"Tinggi": 0, "Sedang": 0, "Rendah": 0, "Belum Dianalisis": 0}
    verification_counts = {
        "Belum Diverifikasi": 0,
        "Sedang Diverifikasi": 0,
        "Selesai Diverifikasi": 0,
    }
    needs_reanalysis_count = 0
    incomplete_count = 0

    for b in beneficiaries:
        if b.needs_reanalysis:
            needs_reanalysis_count += 1
        if not b.is_complete:
            incomplete_count += 1

        if b.latest_analysis:
            cat = b.latest_analysis.priority_category
            priority_counts[cat] = priority_counts.get(cat, 0) + 1
        else:
            priority_counts["Belum Dianalisis"] += 1

        v_status = (
            b.latest_verification.verification_status
            if b.latest_verification
            else "Belum Diverifikasi"
        )
        verification_counts[v_status] = verification_counts.get(v_status, 0) + 1

    latest_analysis = db.query(Analysis).order_by(Analysis.created_at.desc()).first()
    officers_total = db.query(User).count()
    officers_active = db.query(User).filter(User.is_active.is_(True)).count()

    recent_logs = (
        db.query(AuditLog)
        .options(joinedload(AuditLog.user).joinedload(User.role))
        .order_by(AuditLog.created_at.desc())
        .limit(5)
        .all()
    )

    return {
        "total_beneficiaries": total,
        "priority_counts": priority_counts,
        "verification_counts": verification_counts,
        "needs_reanalysis_count": needs_reanalysis_count,
        "incomplete_count": incomplete_count,
        "latest_analysis": {
            "model_version": latest_analysis.model_version if latest_analysis else "v1.0.2",
            "last_run_at": latest_analysis.created_at.isoformat() if latest_analysis else None,
            "analyzed_total": total - priority_counts["Belum Dianalisis"],
        },
        "officers_summary": {
            "total": officers_total,
            "active": officers_active,
            "inactive": officers_total - officers_active,
        },
        "recent_logs": [serialize_audit_log(l).model_dump() for l in recent_logs],
    }


def _filter_report_rows(
    beneficiaries,
    priority: str | None,
    verification_status: str | None,
    period: str | None,
):
    rows = beneficiaries
    if priority and priority != "Semua":
        rows = [
            r
            for r in rows
            if r.latest_analysis and r.latest_analysis.priority_category == priority
        ]
    if verification_status and verification_status != "Semua":
        rows = [
            r
            for r in rows
            if (
                r.latest_verification
                and r.latest_verification.verification_status == verification_status
            )
            or (not r.latest_verification and verification_status == "Belum Diverifikasi")
        ]
    if period and period != "Semua":
        now = datetime.now(timezone.utc)
        if period == "7 Hari Terakhir":
            rows = [r for r in rows if (now - r.updated_at.replace(tzinfo=timezone.utc)).days <= 7]
        elif period == "30 Hari Terakhir":
            rows = [r for r in rows if (now - r.updated_at.replace(tzinfo=timezone.utc)).days <= 30]
    rows.sort(
        key=lambda b: b.latest_analysis.priority_score if b.latest_analysis else -1,
        reverse=True,
    )
    return rows


@router.get("/reports")
def get_report_data(
    priority: str | None = None,
    verification_status: str | None = None,
    period: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = _filter_report_rows(_load_beneficiaries(db), priority, verification_status, period)
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total": len(rows),
        "items": [r.model_dump() for r in rows],
    }


@router.get("/reports/export/excel")
def export_excel(
    priority: str | None = None,
    verification_status: str | None = None,
    period: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = _filter_report_rows(_load_beneficiaries(db), priority, verification_status, period)

    wb = Workbook()
    ws = wb.active
    ws.title = "Rekap Prioritas Bansos"

    headers = [
        "Kode Keluarga",
        "Nama Kepala Keluarga",
        "RT/RW",
        "Penghasilan Bulanan (Rp)",
        "Tanggungan",
        "Kondisi Rumah",
        "Skor Prioritas AI",
        "Kategori Prioritas",
        "Status Verifikasi",
    ]
    ws.append(headers)
    header_fill = PatternFill(start_color="00288E", end_color="00288E", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for r in rows:
        ws.append(
            [
                r.household_code,
                r.head_name,
                f"RT {r.rt}/RW {r.rw}",
                r.monthly_income,
                r.dependents,
                r.house_condition,
                r.latest_analysis.priority_score if r.latest_analysis else "-",
                r.latest_analysis.priority_category if r.latest_analysis else "Belum Dianalisis",
                r.latest_verification.verification_status
                if r.latest_verification
                else "Belum Diverifikasi",
            ]
        )

    for col in ws.columns:
        max_len = max(len(str(cell.value or "")) for cell in col)
        ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 36)

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    log_audit(
        db,
        user_id=current_user.id,
        activity="REPORT_EXPORTED_EXCEL",
        description=f"{current_user.name} mengekspor laporan Excel ({len(rows)} baris).",
        metadata={"row_count": len(rows), "priority_filter": priority or "Semua"},
    )
    return Response(
        content=buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="Laporan_BansosSmart_AI.xlsx"'},
    )


@router.get("/reports/export/pdf")
def export_pdf(
    priority: str | None = None,
    verification_status: str | None = None,
    period: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = _filter_report_rows(_load_beneficiaries(db), priority, verification_status, period)

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=landscape(A4), topMargin=28, bottomMargin=28)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("Laporan Rekomendasi Prioritas Verifikasi - BansosSmart AI", styles["Title"]),
        Paragraph(
            "Catatan Etika: Skor AI merupakan rekomendasi urutan prioritas verifikasi, bukan penetapan kelayakan final.",
            styles["Normal"],
        ),
        Spacer(1, 12),
    ]

    table_data = [
        [
            "Kode",
            "Kepala Keluarga",
            "RT/RW",
            "Penghasilan",
            "Tanggungan",
            "Skor AI",
            "Prioritas",
            "Status Verifikasi",
        ]
    ]
    for r in rows:
        table_data.append(
            [
                r.household_code,
                r.head_name,
                f"{r.rt}/{r.rw}",
                f"Rp {int(r.monthly_income):,}".replace(",", "."),
                str(r.dependents),
                f"{r.latest_analysis.priority_score:.1f}" if r.latest_analysis else "-",
                r.latest_analysis.priority_category if r.latest_analysis else "Belum",
                r.latest_verification.verification_status
                if r.latest_verification
                else "Belum Diverifikasi",
            ]
        )

    table = Table(table_data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#00288e")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#c4c5d5")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#eff4ff")]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(table)
    doc.build(elements)

    log_audit(
        db,
        user_id=current_user.id,
        activity="REPORT_EXPORTED_PDF",
        description=f"{current_user.name} mengekspor laporan PDF ({len(rows)} baris).",
        metadata={"row_count": len(rows), "priority_filter": priority or "Semua"},
    )
    return Response(
        content=buffer.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="Laporan_BansosSmart_AI.pdf"'},
    )
