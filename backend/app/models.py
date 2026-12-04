"""SQLAlchemy ORM models for all 9 PRD entities."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    role_name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")

    users: Mapped[list["User"]] = relationship(back_populates="role")


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role_id: Mapped[str] = mapped_column(ForeignKey("roles.id"), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    role: Mapped["Role"] = relationship(back_populates="users")
    beneficiaries: Mapped[list["Beneficiary"]] = relationship(back_populates="creator")
    verifications: Mapped[list["Verification"]] = relationship(back_populates="officer")
    chat_histories: Mapped[list["ChatHistory"]] = relationship(back_populates="user")
    audit_logs: Mapped[list["AuditLog"]] = relationship(back_populates="user")


class AssistanceProgram(Base):
    __tablename__ = "assistance_programs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    program_name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    analyses: Mapped[list["Analysis"]] = relationship(back_populates="program")


class Beneficiary(Base):
    __tablename__ = "beneficiaries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    household_code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    head_name: Mapped[str] = mapped_column(String(150), index=True, nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    rt: Mapped[str] = mapped_column(String(10), nullable=False)
    rw: Mapped[str] = mapped_column(String(10), nullable=False)
    monthly_income: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    family_size: Mapped[int] = mapped_column(nullable=False)
    dependents: Mapped[int] = mapped_column(nullable=False)
    employment_status: Mapped[str] = mapped_column(String(100), nullable=False)
    house_condition: Mapped[str] = mapped_column(String(100), nullable=False)
    house_ownership: Mapped[str] = mapped_column(String(100), nullable=False)
    income_source: Mapped[str] = mapped_column(String(100), default="Tidak Ada Penghasilan Tetap")
    notes: Mapped[str] = mapped_column(Text, default="")
    needs_reanalysis: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )

    creator: Mapped["User"] = relationship(back_populates="beneficiaries")
    analyses: Mapped[list["Analysis"]] = relationship(
        back_populates="beneficiary",
        cascade="all, delete-orphan",
        order_by="desc(Analysis.created_at)",
    )
    verifications: Mapped[list["Verification"]] = relationship(
        back_populates="beneficiary",
        cascade="all, delete-orphan",
        order_by="desc(Verification.verified_at)",
    )


class Analysis(Base):
    __tablename__ = "analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    beneficiary_id: Mapped[str] = mapped_column(ForeignKey("beneficiaries.id"), nullable=False, index=True)
    program_id: Mapped[str] = mapped_column(ForeignKey("assistance_programs.id"), nullable=False)
    model_version: Mapped[str] = mapped_column(String(30), nullable=False)
    priority_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    priority_category: Mapped[str] = mapped_column(String(20), nullable=False)
    analysis_status: Mapped[str] = mapped_column(String(30), default="Selesai", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    beneficiary: Mapped["Beneficiary"] = relationship(back_populates="analyses")
    program: Mapped["AssistanceProgram"] = relationship(back_populates="analyses")
    explanations: Mapped[list["Explanation"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )


class Explanation(Base):
    __tablename__ = "explanations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    analysis_id: Mapped[str] = mapped_column(ForeignKey("analyses.id"), nullable=False, index=True)
    feature_name: Mapped[str] = mapped_column(String(120), nullable=False)
    feature_value: Mapped[str] = mapped_column(Text, nullable=False)
    contribution_value: Mapped[float] = mapped_column(Numeric(8, 4), nullable=False)
    explanation_text: Mapped[str] = mapped_column(Text, nullable=False)

    analysis: Mapped["Analysis"] = relationship(back_populates="explanations")


class Verification(Base):
    __tablename__ = "verifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    beneficiary_id: Mapped[str] = mapped_column(ForeignKey("beneficiaries.id"), nullable=False, index=True)
    officer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(40), nullable=False)
    verification_notes: Mapped[str] = mapped_column(Text, default="")
    decision_reason: Mapped[str] = mapped_column(Text, default="")
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    beneficiary: Mapped["Beneficiary"] = relationship(back_populates="verifications")
    officer: Mapped["User"] = relationship(back_populates="verifications")


class ChatHistory(Base):
    __tablename__ = "chat_histories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    user: Mapped["User"] = relationship(back_populates="chat_histories")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    activity: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[dict[str, Any]] = mapped_column("metadata", JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    user: Mapped["User | None"] = relationship(back_populates="audit_logs")

