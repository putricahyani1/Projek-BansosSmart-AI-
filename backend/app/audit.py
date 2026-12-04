"""Audit logging helper."""
from typing import Any
from sqlalchemy.orm import Session
from app.models import AuditLog


def log_audit(
    db: Session,
    *,
    user_id: str | None,
    activity: str,
    description: str,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        activity=activity,
        description=description,
        metadata_json=metadata or {},
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry

