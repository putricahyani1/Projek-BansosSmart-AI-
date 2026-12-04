"""Indonesian Chatbot AI with ethical guardrails and read-only Audit Logs."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_admin
from app.database import get_db
from app.models import Analysis, AuditLog, Beneficiary, ChatHistory, User
from app.schemas import AuditLogOut, ChatRequest, ChatResponse
from app.serializers import serialize_audit_log

router = APIRouter()

ELIGIBILITY_KEYWORDS = [
    "layak atau tidak",
    "apakah layak",
    "berhak menerima",
    "pasti dapat",
    "lolos bansos",
    "putuskan penerima",
    "tentukan penerima",
    "tolak bantuan",
    "terima bantuan",
    "layak menerima",
    "tidak layak",
]


def _generate_chatbot_reply(
    question: str, beneficiary: Beneficiary | None
) -> tuple[str, bool]:
    q = question.lower().strip()

    if any(kw in q for kw in ELIGIBILITY_KEYWORDS):
        return (
            "⚠️ **Peringatan Etika & Batasan Sistem:**\n"
            "Saya tidak dapat menentukan apakah seseorang *layak* atau *tidak layak* menerima bantuan sosial. "
            "BansosSmart AI hanya memberikan **rekomendasi urutan prioritas verifikasi** berdasarkan indikator sosial ekonomi. "
            "Keputusan akhir sepenuhnya berada di tangan **petugas dan pemerintah desa** setelah melakukan verifikasi faktual di lapangan.",
            True,
        )

    if any(kw in q for kw in ["shap", "explainable", "xai", "faktor", "kenapa skor", "mengapa"]):
        if beneficiary and beneficiary.analyses:
            latest = beneficiary.analyses[0]
            top_exps = sorted(
                latest.explanations,
                key=lambda e: abs(float(e.contribution_value)),
                reverse=True,
            )[:3]
            factors_str = "\n".join(
                f"- **{e.feature_name}** ({e.feature_value}): kontribusi `{float(e.contribution_value):+.3f}`"
                for e in top_exps
            )
            return (
                f"Untuk **{beneficiary.household_code} ({beneficiary.head_name})**, skor prioritas verifikasi adalah "
                f"**{float(latest.priority_score):.1f}** (Kategori **{latest.priority_category}**).\n\n"
                f"Faktor SHAP paling berpengaruh:\n{factors_str}\n\n"
                "Nilai positif (+) mendorong prioritas verifikasi lebih tinggi, sedangkan nilai negatif (-) menurunkannya. "
                "Gunakan informasi ini sebagai panduan saat melakukan pengecekan lapangan.",
                False,
            )
        return (
            "**SHAP (SHapley Additive exPlanations)** adalah metode Explainable AI yang mengukur kontribusi tiap indikator "
            "(seperti penghasilan bulanan, jumlah tanggungan, dan kondisi tempat tinggal) terhadap skor prioritas. "
            "Nilai positif (+) berarti faktor tersebut meningkatkan prioritas verifikasi, sedangkan negatif (-) menurunkannya."
        ), False

    if any(kw in q for kw in ["skor", "kategori", "tinggi", "sedang", "rendah"]):
        return (
            "Rentang kategori rekomendasi prioritas verifikasi pada prototipe BansosSmart AI:\n"
            "- **Prioritas Tinggi (70–100):** Disarankan untuk didahulukan dalam jadwal verifikasi faktual.\n"
            "- **Prioritas Sedang (40–69):** Masuk antrean evaluasi dan verifikasi lanjutan.\n"
            "- **Prioritas Rendah (0–39):** Kondisi indikator relatif lebih stabil.\n\n"
            "Catatan: Skor ini bukan probabilitas pasti kelayakan penerima bantuan.",
            False,
        )

    if any(kw in q for kw in ["verifikasi", "berbeda", "cara", "ubah status", "duplikat", "ganda"]):
        return (
            "Panduan singkat penggunaan fitur:\n"
            "1. **Data Calon Penerima:** Gunakan kode keluarga (`KRT-xxx`). Sistem otomatis memeriksa kelengkapan & indikasi data ganda.\n"
            "2. **Analisis AI:** Jalankan analisis batch pada data yang sudah lengkap.\n"
            "3. **Verifikasi Lapangan:** Pilih status (`Belum`, `Sedang`, `Selesai Diverifikasi`). Jika temuan lapangan berbeda dari rekomendasi AI, catat pada kolom *Alasan Perbedaan Keputusan* — catatan ini tidak mengubah bobot model ML secara otomatis (FR-58).",
            False,
        )

    if beneficiary and beneficiary.analyses:
        latest = beneficiary.analyses[0]
        return (
            f"Saat ini Anda sedang meninjau **{beneficiary.household_code} ({beneficiary.head_name})** "
            f"dengan skor prioritas **{float(latest.priority_score):.1f}** ({latest.priority_category}). "
            "Anda dapat menanyakan arti skor, kontribusi faktor SHAP, atau panduan verifikasi lapangan.",
            False,
        )

    return (
        "Halo! Saya Asisten BansosSmart AI. Saya dapat membantu menjelaskan:\n"
        "- Cara menggunakan fitur pendataan, analisis AI, dan verifikasi lapangan.\n"
        "- Arti skor prioritas (Tinggi/Sedang/Rendah) dan grafik kontribusi **SHAP**.\n"
        "- Ringkasan faktor untuk data calon penerima yang Anda pilih.\n\n"
        "Jika pertanyaan membutuhkan keputusan resmi di luar panduan sistem, silakan konsultasikan dengan petugas/admin desa.",
        False,
    )


@router.get("/chatbot/history", response_model=list[ChatResponse])
def get_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ChatHistory)
        .filter(ChatHistory.user_id == current_user.id)
        .order_by(ChatHistory.created_at.asc())
        .limit(50)
        .all()
    )
    return [
        ChatResponse(
            id=r.id,
            question=r.question,
            answer=r.answer,
            guardrail_triggered="Peringatan Etika" in r.answer,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/chatbot", response_model=ChatResponse)
def ask_chatbot(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    beneficiary = None
    if payload.beneficiary_id:
        beneficiary = (
            db.query(Beneficiary)
            .options(joinedload(Beneficiary.analyses).joinedload(Analysis.explanations))
            .filter(Beneficiary.id == payload.beneficiary_id)
            .first()
        )

    answer, guardrail_triggered = _generate_chatbot_reply(payload.question, beneficiary)
    record = ChatHistory(
        user_id=current_user.id,
        question=payload.question.strip(),
        answer=answer,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return ChatResponse(
        id=record.id,
        question=record.question,
        answer=record.answer,
        guardrail_triggered=guardrail_triggered,
        created_at=record.created_at,
    )


@router.get("/audit-logs", response_model=list[AuditLogOut])
def get_audit_logs(
    activity: str | None = None,
    limit: int = 100,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog).options(
        joinedload(AuditLog.user).joinedload(User.role)
    )
    if activity and activity != "Semua":
        query = query.filter(AuditLog.activity == activity)
    logs = query.order_by(AuditLog.created_at.desc()).limit(min(limit, 500)).all()
    return [serialize_audit_log(l) for l in logs]
