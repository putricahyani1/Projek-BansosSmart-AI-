"""Pydantic v2 request and response schemas."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=3)


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    is_active: bool
    created_at: datetime
    verification_count: int = 0


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6)
    role_name: Literal["Admin", "Petugas"] = "Petugas"
    is_active: bool = True


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: str | None = Field(default=None, min_length=5, max_length=160)
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=6)


class BeneficiaryCreate(BaseModel):
    household_code: str = Field(..., min_length=3, max_length=50)
    head_name: str = Field(..., min_length=2, max_length=150)
    address: str = Field(..., min_length=5)
    rt: str = Field(..., min_length=1, max_length=10)
    rw: str = Field(..., min_length=1, max_length=10)
    monthly_income: float = Field(..., ge=0)
    family_size: int = Field(..., ge=1, le=30)
    dependents: int = Field(..., ge=0, le=30)
    employment_status: str = Field(..., min_length=2)
    house_condition: str = Field(..., min_length=2)
    house_ownership: str = Field(..., min_length=2)
    income_source: str = Field(default="Tidak Ada Penghasilan Tetap")
    notes: str = ""
    force_save: bool = False


class BeneficiaryUpdate(BaseModel):
    head_name: str | None = Field(default=None, min_length=2, max_length=150)
    address: str | None = Field(default=None, min_length=5)
    rt: str | None = Field(default=None, min_length=1, max_length=10)
    rw: str | None = Field(default=None, min_length=1, max_length=10)
    monthly_income: float | None = Field(default=None, ge=0)
    family_size: int | None = Field(default=None, ge=1, le=30)
    dependents: int | None = Field(default=None, ge=0, le=30)
    employment_status: str | None = None
    house_condition: str | None = None
    house_ownership: str | None = None
    income_source: str | None = None
    notes: str | None = None


class ExplanationOut(BaseModel):
    id: str
    feature_name: str
    feature_value: str
    contribution_value: float
    explanation_text: str


class AnalysisOut(BaseModel):
    id: str
    beneficiary_id: str
    model_version: str
    priority_score: float
    priority_category: str
    analysis_status: str
    created_at: datetime
    explanations: list[ExplanationOut] = []


class VerificationOut(BaseModel):
    id: str
    beneficiary_id: str
    officer_id: str
    officer_name: str
    verification_status: str
    verification_notes: str
    decision_reason: str
    verified_at: datetime


class BeneficiaryOut(BaseModel):
    id: str
    household_code: str
    head_name: str
    address: str
    rt: str
    rw: str
    monthly_income: float
    family_size: int
    dependents: int
    employment_status: str
    house_condition: str
    house_ownership: str
    income_source: str
    notes: str
    needs_reanalysis: bool
    is_complete: bool
    created_by: str
    created_at: datetime
    updated_at: datetime
    latest_analysis: AnalysisOut | None = None
    latest_verification: VerificationOut | None = None


class VerificationCreate(BaseModel):
    beneficiary_id: str
    verification_status: Literal[
        "Belum Diverifikasi", "Sedang Diverifikasi", "Selesai Diverifikasi"
    ]
    verification_notes: str = ""
    decision_reason: str = ""


class RunAnalysisRequest(BaseModel):
    beneficiary_ids: list[str] | None = None


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1500)
    beneficiary_id: str | None = None


class ChatResponse(BaseModel):
    id: str
    question: str
    answer: str
    guardrail_triggered: bool = False
    created_at: datetime


class AuditLogOut(BaseModel):
    id: str
    user_id: str | None
    user_name: str
    user_role: str
    activity: str
    description: str
    metadata: dict[str, Any]
    created_at: datetime

