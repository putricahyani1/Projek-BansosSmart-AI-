"""Beneficiary CRUD, duplicate detection, and needs_reanalysis flagging."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.auth import get_current_user
from app.database import get_db
from app.models import Analysis, Beneficiary, User, Verification
from app.schemas import BeneficiaryCreate, BeneficiaryOut, BeneficiaryUpdate
from app.serializers import serialize_beneficiary

router = APIRouter()


def _base_query(db: Session):
    return db.query(Beneficiary).options(
        joinedload(Beneficiary.analyses).joinedload(Analysis.explanations),
        joinedload(Beneficiary.verifications).joinedload(Verification.officer),
    )


@router.get("", response_model=list[BeneficiaryOut])
def list_beneficiaries(
    search: str | None = None,
    priority: str | None = None,
    verification_status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = _base_query(db)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            (Beneficiary.household_code.ilike(like))
            | (Beneficiary.head_name.ilike(like))
            | (Beneficiary.address.ilike(like))
        )

    items = query.order_by(Beneficiary.updated_at.desc()).all()
    results = [serialize_beneficiary(b) for b in items]

    if priority and priority != "Semua":
        results = [
            r
            for r in results
            if r.latest_analysis and r.latest_analysis.priority_category == priority
        ]
    if verification_status and verification_status != "Semua":
        results = [
            r
            for r in results
            if (
                r.latest_verification
                and r.latest_verification.verification_status == verification_status
            )
            or (
                not r.latest_verification
                and verification_status == "Belum Diverifikasi"
            )
        ]

    return results


@router.get("/{beneficiary_id}", response_model=BeneficiaryOut)
def get_beneficiary(
    beneficiary_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = _base_query(db).filter(Beneficiary.id == beneficiary_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Data calon penerima tidak ditemukan.")
    return serialize_beneficiary(item)


@router.post("", response_model=BeneficiaryOut, status_code=status.HTTP_201_CREATED)
def create_beneficiary(
    payload: BeneficiaryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    code_norm = payload.household_code.strip().upper()
    if db.query(Beneficiary).filter(Beneficiary.household_code == code_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kode keluarga {code_norm} sudah terdaftar.",
        )

    if not payload.force_save:
        dup = (
            db.query(Beneficiary)
            .filter(
                Beneficiary.head_name.ilike(f"%{payload.head_name.strip()}%"),
                Beneficiary.rt == payload.rt.strip(),
                Beneficiary.rw == payload.rw.strip(),
            )
            .first()
        )
        if dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "DUPLICATE_SUSPECTED",
                    "message": (
                        f"Terindikasi data ganda: {dup.head_name} ({dup.household_code}) "
                        f"sudah terdaftar di RT {dup.rt}/RW {dup.rw}."
                    ),
                    "existing_household_code": dup.household_code,
                },
            )

    new_item = Beneficiary(
        household_code=code_norm,
        head_name=payload.head_name.strip(),
        address=payload.address.strip(),
        rt=payload.rt.strip(),
        rw=payload.rw.strip(),
        monthly_income=payload.monthly_income,
        family_size=payload.family_size,
        dependents=payload.dependents,
        employment_status=payload.employment_status,
        house_condition=payload.house_condition,
        house_ownership=payload.house_ownership,
        income_source=payload.income_source,
        notes=payload.notes.strip(),
        needs_reanalysis=False,
        created_by=current_user.id,
    )
    db.add(new_item)
    db.flush()

    db.add(
        Verification(
            beneficiary_id=new_item.id,
            officer_id=current_user.id,
            verification_status="Belum Diverifikasi",
            verification_notes="Data baru ditambahkan, menunggu analisis dan verifikasi.",
            decision_reason="",
        )
    )
    db.commit()

    created = _base_query(db).filter(Beneficiary.id == new_item.id).first()
    log_audit(
        db,
        user_id=current_user.id,
        activity="BENEFICIARY_CREATED",
        description=f"Menambahkan calon penerima {new_item.household_code} ({new_item.head_name}).",
        metadata={"household_code": new_item.household_code},
    )
    return serialize_beneficiary(created)


@router.put("/{beneficiary_id}", response_model=BeneficiaryOut)
def update_beneficiary(
    beneficiary_id: str,
    payload: BeneficiaryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = _base_query(db).filter(Beneficiary.id == beneficiary_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Data calon penerima tidak ditemukan.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(item, field, val.strip() if isinstance(val, str) else val)

    if item.analyses:
        item.needs_reanalysis = True

    db.commit()
    updated = _base_query(db).filter(Beneficiary.id == beneficiary_id).first()
    log_audit(
        db,
        user_id=current_user.id,
        activity="BENEFICIARY_UPDATED",
        description=f"Memperbarui data {item.household_code} ({item.head_name}).",
        metadata={
            "household_code": item.household_code,
            "needs_reanalysis": item.needs_reanalysis,
            "updated_fields": list(update_data.keys()),
        },
    )
    return serialize_beneficiary(updated)


@router.delete("/{beneficiary_id}")
def delete_beneficiary(
    beneficiary_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(Beneficiary).filter(Beneficiary.id == beneficiary_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Data calon penerima tidak ditemukan.")

    code = item.household_code
    name = item.head_name
    db.delete(item)
    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        activity="BENEFICIARY_DELETED",
        description=f"Menghapus data calon penerima {code} ({name}).",
        metadata={"household_code": code},
    )
    return {"message": f"Data {code} berhasil dihapus."}
