"""Field verification endpoints (FR-53..FR-58). Never retrains/modifies ML weights."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.auth import get_current_user
from app.database import get_db
from app.models import Beneficiary, User, Verification
from app.schemas import VerificationCreate, VerificationOut
from app.serializers import serialize_verification

router = APIRouter()


@router.get("/{beneficiary_id}", response_model=list[VerificationOut])
def get_verification_history(
    beneficiary_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Verification)
        .options(joinedload(Verification.officer))
        .filter(Verification.beneficiary_id == beneficiary_id)
        .order_by(Verification.verified_at.desc())
        .all()
    )
    return [serialize_verification(v) for v in items]


@router.post("", response_model=VerificationOut, status_code=status.HTTP_201_CREATED)
def record_verification(
    payload: VerificationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    beneficiary = db.query(Beneficiary).filter(Beneficiary.id == payload.beneficiary_id).first()
    if not beneficiary:
        raise HTTPException(status_code=404, detail="Data calon penerima tidak ditemukan.")

    verification = Verification(
        beneficiary_id=beneficiary.id,
        officer_id=current_user.id,
        verification_status=payload.verification_status,
        verification_notes=payload.verification_notes.strip(),
        decision_reason=payload.decision_reason.strip(),
    )
    db.add(verification)
    db.commit()

    saved = (
        db.query(Verification)
        .options(joinedload(Verification.officer))
        .filter(Verification.id == verification.id)
        .first()
    )

    log_audit(
        db,
        user_id=current_user.id,
        activity="VERIFICATION_RECORDED",
        description=(
            f"Verifikasi {beneficiary.household_code} diubah menjadi "
            f"'{payload.verification_status}'."
        ),
        metadata={
            "household_code": beneficiary.household_code,
            "status": payload.verification_status,
            "has_decision_reason": bool(payload.decision_reason.strip()),
        },
    )
    return serialize_verification(saved)
