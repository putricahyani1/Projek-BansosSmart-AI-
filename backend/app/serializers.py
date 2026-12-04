"""Shared serialization helpers for FastAPI routers."""
from __future__ import annotations

from app.models import Analysis, AuditLog, Beneficiary, User, Verification
from app.schemas import (
    AnalysisOut,
    AuditLogOut,
    BeneficiaryOut,
    ExplanationOut,
    UserOut,
    VerificationOut,
)


def is_beneficiary_complete(b: Beneficiary) -> bool:
    required_strings = [
        b.household_code,
        b.head_name,
        b.address,
        b.rt,
        b.rw,
        b.employment_status,
        b.house_condition,
        b.house_ownership,
    ]
    return (
        all(bool(str(v or "").strip()) for v in required_strings)
        and b.monthly_income is not None
        and float(b.monthly_income) >= 0
        and b.family_size is not None
        and int(b.family_size) >= 1
        and b.dependents is not None
        and int(b.dependents) >= 0
    )


def serialize_user(u: User, verification_count: int = 0) -> UserOut:
    return UserOut(
        id=u.id,
        name=u.name,
        email=u.email,
        role=u.role.role_name if u.role else "Petugas",
        is_active=u.is_active,
        created_at=u.created_at,
        verification_count=verification_count,
    )


def serialize_analysis(a: Analysis) -> AnalysisOut:
    exps = sorted(
        a.explanations,
        key=lambda e: abs(float(e.contribution_value)),
        reverse=True,
    )
    return AnalysisOut(
        id=a.id,
        beneficiary_id=a.beneficiary_id,
        model_version=a.model_version,
        priority_score=float(a.priority_score),
        priority_category=a.priority_category,
        analysis_status=a.analysis_status,
        created_at=a.created_at,
        explanations=[
            ExplanationOut(
                id=e.id,
                feature_name=e.feature_name,
                feature_value=e.feature_value,
                contribution_value=float(e.contribution_value),
                explanation_text=e.explanation_text,
            )
            for e in exps
        ],
    )


def serialize_verification(v: Verification) -> VerificationOut:
    return VerificationOut(
        id=v.id,
        beneficiary_id=v.beneficiary_id,
        officer_id=v.officer_id,
        officer_name=v.officer.name if v.officer else "Petugas",
        verification_status=v.verification_status,
        verification_notes=v.verification_notes or "",
        decision_reason=v.decision_reason or "",
        verified_at=v.verified_at,
    )


def serialize_beneficiary(b: Beneficiary) -> BeneficiaryOut:
    latest_analysis = serialize_analysis(b.analyses[0]) if b.analyses else None
    latest_verification = serialize_verification(b.verifications[0]) if b.verifications else None
    return BeneficiaryOut(
        id=b.id,
        household_code=b.household_code,
        head_name=b.head_name,
        address=b.address,
        rt=b.rt,
        rw=b.rw,
        monthly_income=float(b.monthly_income),
        family_size=int(b.family_size),
        dependents=int(b.dependents),
        employment_status=b.employment_status,
        house_condition=b.house_condition,
        house_ownership=b.house_ownership,
        income_source=b.income_source or "Tidak Ada Penghasilan Tetap",
        notes=b.notes or "",
        needs_reanalysis=bool(b.needs_reanalysis),
        is_complete=is_beneficiary_complete(b),
        created_by=b.created_by,
        created_at=b.created_at,
        updated_at=b.updated_at,
        latest_analysis=latest_analysis,
        latest_verification=latest_verification,
    )


def serialize_audit_log(log: AuditLog) -> AuditLogOut:
    return AuditLogOut(
        id=log.id,
        user_id=log.user_id,
        user_name=log.user.name if log.user else "Sistem",
        user_role=log.user.role.role_name if log.user and log.user.role else "System",
        activity=log.activity,
        description=log.description,
        metadata=log.metadata_json or {},
        created_at=log.created_at,
    )

