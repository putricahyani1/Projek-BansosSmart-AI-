"""Admin-only user & officer account management endpoints."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.auth import hash_password, require_admin
from app.database import get_db
from app.models import Role, User, Verification
from app.schemas import UserCreate, UserOut, UserUpdate
from app.serializers import serialize_user

router = APIRouter()


@router.get("", response_model=list[UserOut])
def list_users(
    status_filter: str | None = None,
    search: str | None = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(User).options(joinedload(User.role))
    if status_filter == "active":
        query = query.filter(User.is_active.is_(True))
    elif status_filter == "inactive":
        query = query.filter(User.is_active.is_(False))
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((User.name.ilike(like)) | (User.email.ilike(like)))

    users = query.order_by(User.created_at.desc()).all()
    counts = dict(
        db.query(Verification.officer_id, func.count(Verification.id))
        .group_by(Verification.officer_id)
        .all()
    )
    return [serialize_user(u, verification_count=int(counts.get(u.id, 0))) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email_norm = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email sudah terdaftar di sistem.",
        )

    role = db.query(Role).filter(Role.role_name == payload.role_name).first()
    if not role:
        raise HTTPException(status_code=400, detail="Role tidak ditemukan.")

    new_user = User(
        name=payload.name.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        is_active=payload.is_active,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    log_audit(
        db,
        user_id=admin.id,
        activity="USER_CREATED",
        description=f"Admin membuat akun {new_user.name} ({payload.role_name}).",
        metadata={"target_email": new_user.email, "role": payload.role_name},
    )
    return serialize_user(new_user)


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: str,
    payload: UserUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = (
        db.query(User).options(joinedload(User.role)).filter(User.id == user_id).first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan.")

    changes: dict[str, object] = {}
    if payload.name is not None:
        target.name = payload.name.strip()
        changes["name"] = target.name
    if payload.email is not None:
        email_norm = payload.email.strip().lower()
        conflict = (
            db.query(User).filter(User.email == email_norm, User.id != user_id).first()
        )
        if conflict:
            raise HTTPException(status_code=409, detail="Email sudah digunakan akun lain.")
        target.email = email_norm
        changes["email"] = email_norm
    if payload.is_active is not None:
        if target.id == admin.id and not payload.is_active:
            raise HTTPException(
                status_code=400, detail="Anda tidak dapat menonaktifkan akun sendiri."
            )
        target.is_active = payload.is_active
        changes["is_active"] = payload.is_active
    if payload.password is not None:
        target.password_hash = hash_password(payload.password)
        changes["password_reset"] = True

    db.commit()
    db.refresh(target)

    log_audit(
        db,
        user_id=admin.id,
        activity="USER_UPDATED",
        description=f"Admin memperbarui akun {target.name}.",
        metadata={"target_id": target.id, "changes": changes},
    )
    return serialize_user(target)

