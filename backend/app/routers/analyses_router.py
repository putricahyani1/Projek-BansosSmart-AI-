"""ML priority analysis execution, ranking, SHAP explanations, and model info."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.auth import get_current_user
from app.database import get_db
from app.models import (
    Analysis,
    AssistanceProgram,
    Beneficiary,
    Explanation,
    User,
    Verification,
)
from app.schemas import AnalysisOut, RunAnalysisRequest
from app.serializers import (
    is_beneficiary_complete,
    serialize_analysis,
    serialize_beneficiary,
)
from ml_service.predictor import get_model_metadata, predict_priority

router = APIRouter()


@router.get("/model-info")
def model_info(current_user: User = Depends(get_current_user)):
    try:
        return get_model_metadata()
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Model Machine Learning belum tersedia: {exc}",
        )


@router.get("/ranking")
def get_ranking(
    priority: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Beneficiary)
        .options(
            joinedload(Beneficiary.analyses).joinedload(Analysis.explanations),
            joinedload(Beneficiary.verifications).joinedload(Verification.officer),
        )
        .all()
    )
    serialized = [serialize_beneficiary(b) for b in items if b.analyses]
    if priority and priority != "Semua":
        serialized = [
            b
            for b in serialized
            if b.latest_analysis and b.latest_analysis.priority_category == priority
        ]
    serialized.sort(
        key=lambda b: b.latest_analysis.priority_score if b.latest_analysis else -1,
        reverse=True,
    )
    return serialized


@router.post("/run")
def run_analysis(
    payload: RunAnalysisRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    program = db.query(AssistanceProgram).filter(AssistanceProgram.is_active.is_(True)).first()
    if not program:
        raise HTTPException(status_code=400, detail="Program bantuan aktif belum tersedia.")

    query = db.query(Beneficiary)
    if payload and payload.beneficiary_ids:
        query = query.filter(Beneficiary.id.in_(payload.beneficiary_ids))
    candidates = query.all()

    if not candidates:
        raise HTTPException(status_code=404, detail="Tidak ada data calon penerima untuk dianalisis.")

    analyzed_count = 0
    skipped_incomplete: list[str] = []

    try:
        for b in candidates:
            if not is_beneficiary_complete(b):
                skipped_incomplete.append(b.household_code)
                continue

            pred = predict_priority(
                {
                    "monthly_income": float(b.monthly_income),
                    "family_size": int(b.family_size),
                    "dependents": int(b.dependents),
                    "employment_status": b.employment_status,
                    "house_condition": b.house_condition,
                    "house_ownership": b.house_ownership,
                    "income_source": b.income_source,
                }
            )

            analysis = Analysis(
                beneficiary_id=b.id,
                program_id=program.id,
                model_version=pred["model_version"],
                priority_score=pred["priority_score"],
                priority_category=pred["priority_category"],
                analysis_status="Selesai",
            )
            db.add(analysis)
            db.flush()

            for exp in pred["explanations"]:
                db.add(
                    Explanation(
                        analysis_id=analysis.id,
                        feature_name=exp["feature_name"],
                        feature_value=exp["feature_value"],
                        contribution_value=exp["contribution_value"],
                        explanation_text=exp["explanation_text"],
                    )
                )

            b.needs_reanalysis = False
            analyzed_count += 1

        db.commit()
    except Exception as exc:
        db.rollback()
        log_audit(
            db,
            user_id=current_user.id,
            activity="ANALYSIS_FAILED",
            description=f"Analisis AI gagal dijalankan: {exc}",
        )
        raise HTTPException(
            status_code=500,
            detail=f"Proses analisis AI gagal. Silakan coba kembali. ({exc})",
        )

    log_audit(
        db,
        user_id=current_user.id,
        activity="ANALYSIS_RUN",
        description=f"Menjalankan analisis AI untuk {analyzed_count} calon penerima.",
        metadata={
            "analyzed_count": analyzed_count,
            "skipped_incomplete": skipped_incomplete,
        },
    )
    return {
        "analyzed_count": analyzed_count,
        "skipped_incomplete": skipped_incomplete,
        "message": f"Analisis AI selesai untuk {analyzed_count} data.",
    }


@router.get("/{beneficiary_id}/explanation", response_model=AnalysisOut)
def get_beneficiary_explanation(
    beneficiary_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = (
        db.query(Analysis)
        .options(joinedload(Analysis.explanations))
        .filter(Analysis.beneficiary_id == beneficiary_id)
        .order_by(Analysis.created_at.desc())
        .first()
    )
    if not analysis:
        raise HTTPException(
            status_code=404,
            detail="Hasil analisis AI belum tersedia untuk calon penerima ini.",
        )
    return serialize_analysis(analysis)

