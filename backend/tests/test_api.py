"""End-to-end API verification tests for BansosSmart AI."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
for p in (str(BACKEND_DIR), str(PROJECT_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.database import Base, SessionLocal, engine
from app.main import app
from app.seed import seed_database


async def run_all_checks() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        r = await client.get("/api/health")
        assert r.status_code == 200 and r.json()["status"] == "ok", r.text

        r_admin = await client.post(
            "/api/auth/login",
            json={"email": "andi@bansos.go.id", "password": "admin123"},
        )
        assert r_admin.status_code == 200, r_admin.text
        admin_token = r_admin.json()["access_token"]

        r_petugas = await client.post(
            "/api/auth/login",
            json={"email": "siti@bansos.go.id", "password": "petugas123"},
        )
        assert r_petugas.status_code == 200, r_petugas.text
        petugas_token = r_petugas.json()["access_token"]

        admin_h = {"Authorization": f"Bearer {admin_token}"}
        petugas_h = {"Authorization": f"Bearer {petugas_token}"}

        r_rbac = await client.get("/api/users", headers=petugas_h)
        assert r_rbac.status_code == 403, f"Expected 403, got {r_rbac.status_code}"

        r_bens = await client.get("/api/beneficiaries", headers=petugas_h)
        assert r_bens.status_code == 200 and len(r_bens.json()) >= 8
        first_ben = r_bens.json()[0]

        r_dup = await client.post(
            "/api/beneficiaries",
            headers=petugas_h,
            json={
                "household_code": "KRT-DUP-TEST",
                "head_name": first_ben["head_name"],
                "address": first_ben["address"],
                "rt": first_ben["rt"],
                "rw": first_ben["rw"],
                "monthly_income": 500000,
                "family_size": 4,
                "dependents": 2,
                "employment_status": "Buruh Harian / Tidak Tetap",
                "house_condition": "Kurang Layak",
                "house_ownership": "Kontrak / Sewa",
                "income_source": "Upah Harian",
            },
        )
        assert r_dup.status_code == 409, f"Expected 409 duplicate, got {r_dup.status_code}"

        r_shap = await client.get(
            f"/api/analyses/{first_ben['id']}/explanation", headers=petugas_h
        )
        assert r_shap.status_code == 200 and len(r_shap.json()["explanations"]) >= 7

        old_score = first_ben["latest_analysis"]["priority_score"]
        r_ver = await client.post(
            "/api/verifications",
            headers=petugas_h,
            json={
                "beneficiary_id": first_ben["id"],
                "verification_status": "Sedang Diverifikasi",
                "verification_notes": "Uji verifikasi lapangan",
                "decision_reason": "Perlu konfirmasi ulang di lapangan",
            },
        )
        assert r_ver.status_code == 201
        r_after = await client.get(
            f"/api/beneficiaries/{first_ben['id']}", headers=petugas_h
        )
        assert r_after.json()["latest_analysis"]["priority_score"] == old_score

        r_chat = await client.post(
            "/api/chatbot",
            headers=petugas_h,
            json={
                "question": "Apakah keluarga ini layak atau tidak menerima bantuan?",
                "beneficiary_id": first_ben["id"],
            },
        )
        assert r_chat.status_code == 200 and r_chat.json()["guardrail_triggered"] is True

        r_pdf = await client.get("/api/reports/export/pdf", headers=admin_h)
        assert r_pdf.status_code == 200 and r_pdf.content.startswith(b"%PDF")

        r_xlsx = await client.get("/api/reports/export/excel", headers=admin_h)
        assert r_xlsx.status_code == 200 and len(r_xlsx.content) > 1000

    print("ALL BANSOSSMART AI API CHECKS PASSED!")


if __name__ == "__main__":
    asyncio.run(run_all_checks())
