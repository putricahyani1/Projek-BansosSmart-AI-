"""Main FastAPI application entry point for BansosSmart AI."""
from __future__ import annotations

import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    analyses_router,
    auth_router,
    beneficiaries_router,
    chatbot_audit_router,
    dashboard_reports_router,
    users_router,
    verifications_router,
)
from app.seed import seed_database
from ml_service.predictor import get_model_metadata


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.2",
    description="API Sistem Pendukung Keputusan Rekomendasi Prioritas Penerima Bantuan Sosial",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router, prefix="/api/auth", tags=["Auth"])
app.include_router(users_router.router, prefix="/api/users", tags=["Users"])
app.include_router(beneficiaries_router.router, prefix="/api/beneficiaries", tags=["Beneficiaries"])
app.include_router(analyses_router.router, prefix="/api/analyses", tags=["Analyses & XAI"])
app.include_router(verifications_router.router, prefix="/api/verifications", tags=["Verifications"])
app.include_router(dashboard_reports_router.router, prefix="/api", tags=["Dashboard & Reports"])
app.include_router(chatbot_audit_router.router, prefix="/api", tags=["Chatbot & Audit"])


@app.get("/api/health")
def health_check():
    try:
        meta = get_model_metadata()
        model_version = meta["model_version"]
        ml_ready = True
    except Exception:
        model_version = "unavailable"
        ml_ready = False
    return {
        "status": "ok",
        "model_version": model_version,
        "ml_ready": ml_ready,
    }

