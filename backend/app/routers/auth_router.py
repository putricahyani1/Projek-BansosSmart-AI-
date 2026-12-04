"""Authentication endpoints: login, me, logout."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.auth import create_access_token, get_current_user, verify_password
from app.database import get_db
from app.models import User
from app.schemas import LoginRequest, TokenResponse, UserOut
from app.serializers import serialize_user

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == payload.email.strip().lower())
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        log_audit(
            db,
            user_id=user.id if user else None,
            activity="LOGIN_FAILED",
            description=f"Percobaan login gagal untuk email {payload.email}",
            metadata={"email": payload.email},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau password tidak sesuai.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akun Anda nonaktif. Hubungi Admin desa untuk mengaktifkan kembali.",
        )

    token = create_access_token({"sub": user.id, "role": user.role.role_name})
    log_audit(
        db,
        user_id=user.id,
        activity="LOGIN_SUCCESS",
        description=f"{user.name} ({user.role.role_name}) masuk ke sistem.",
        metadata={"role": user.role.role_name},
    )
    return TokenResponse(access_token=token, user=serialize_user(user))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log_audit(
        db,
        user_id=current_user.id,
        activity="LOGOUT",
        description=f"{current_user.name} keluar dari sistem.",
    )
    return {"message": "Logout berhasil."}

