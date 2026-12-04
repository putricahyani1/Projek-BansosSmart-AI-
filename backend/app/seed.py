"""Automatic database seeding for MVP demonstration."""
from __future__ import annotations

import sys
from pathlib import Path

from sqlalchemy.orm import Session

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.auth import hash_password
from app.models import (
    Analysis,
    AssistanceProgram,
    AuditLog,
    Beneficiary,
    Explanation,
    Role,
    User,
    Verification,
)
from ml_service.predictor import predict_priority


SAMPLE_HOUSEHOLDS = [
    {
        "household_code": "KRT-001",
        "head_name": "Budi Hartono",
        "address": "Jl. Melati No. 12, Desa Sukamaju",
        "rt": "001",
        "rw": "002",
        "monthly_income": 450000,
        "family_size": 5,
        "dependents": 4,
        "employment_status": "Buruh Harian / Tidak Tetap",
        "house_condition": "Tidak Layak Huni",
        "house_ownership": "Menumpang / Bebas Sewa",
        "income_source": "Upah Harian",
        "notes": "Atap rumah bocor, kepala keluarga bekerja serabutan.",
        "verification": ("Belum Diverifikasi", "Menunggu jadwal survei lapangan RT 001.", ""),
    },
    {
        "household_code": "KRT-002",
        "head_name": "Suryani",
        "address": "Gg. Kenanga No. 4, Desa Sukamaju",
        "rt": "002",
        "rw": "002",
        "monthly_income": 300000,
        "family_size": 4,
        "dependents": 3,
        "employment_status": "Tidak Bekerja",
        "house_condition": "Tidak Layak Huni",
        "house_ownership": "Kontrak / Sewa",
        "income_source": "Bantuan Keluarga / Sosial",
        "notes": "Ibu rumah tangga lansia dengan tanggungan cucu sekolah.",
        "verification": ("Sedang Diverifikasi", "Petugas sedang melakukan kunjungan rumah.", ""),
    },
    {
        "household_code": "KRT-003",
        "head_name": "Ahmad Fauzi",
        "address": "Jl. Mawar No. 27, Desa Sukamaju",
        "rt": "003",
        "rw": "001",
        "monthly_income": 1250000,
        "family_size": 4,
        "dependents": 2,
        "employment_status": "Petani / Nelayan Kecil",
        "house_condition": "Kurang Layak",
        "house_ownership": "Milik Sendiri",
        "income_source": "Upah Harian",
        "notes": "Penghasilan musiman tergantung panen.",
        "verification": ("Selesai Diverifikasi", "Kondisi rumah sesuai data, masuk daftar prioritas verifikasi.", ""),
    },
    {
        "household_code": "KRT-004",
        "head_name": "Dewi Lestari",
        "address": "Jl. Anggrek No. 8, Desa Sukamaju",
        "rt": "001",
        "rw": "003",
        "monthly_income": 1850000,
        "family_size": 3,
        "dependents": 1,
        "employment_status": "Pedagang Kecil / UMKM",
        "house_condition": "Cukup Layak",
        "house_ownership": "Kontrak / Sewa",
        "income_source": "Usaha Mikro",
        "notes": "Warung kelontong kecil di depan rumah kontrakan.",
        "verification": ("Belum Diverifikasi", "", ""),
    },
    {
        "household_code": "KRT-005",
        "head_name": "Slamet Riyadi",
        "address": "Dusun Krajan RT 04, Desa Sukamaju",
        "rt": "004",
        "rw": "001",
        "monthly_income": 600000,
        "family_size": 6,
        "dependents": 5,
        "employment_status": "Buruh Harian / Tidak Tetap",
        "house_condition": "Kurang Layak",
        "house_ownership": "Menumpang / Bebas Sewa",
        "income_source": "Upah Harian",
        "notes": "Memiliki 3 anak usia sekolah dan 1 lansia.",
        "verification": ("Selesai Diverifikasi", "Validasi faktual mengonfirmasi kondisi rentan ekonomi.", ""),
    },
    {
        "household_code": "KRT-006",
        "head_name": "Hendra Wijaya",
        "address": "Jl. Flamboyan No. 19, Desa Sukamaju",
        "rt": "002",
        "rw": "004",
        "monthly_income": 3400000,
        "family_size": 3,
        "dependents": 1,
        "employment_status": "Karyawan Swasta",
        "house_condition": "Layak Huni",
        "house_ownership": "Milik Sendiri",
        "income_source": "Gaji Bulanan Tetap",
        "notes": "Penghasilan tetap setiap bulan.",
        "verification": ("Selesai Diverifikasi", "Kondisi ekonomi stabil dan tercukupi.", ""),
    },
    {
        "household_code": "KRT-007",
        "head_name": "Ratna Sari",
        "address": "Gg. Dahlia No. 11, Desa Sukamaju",
        "rt": "003",
        "rw": "003",
        "monthly_income": 950000,
        "family_size": 4,
        "dependents": 3,
        "employment_status": "Pedagang Kecil / UMKM",
        "house_condition": "Kurang Layak",
        "house_ownership": "Kontrak / Sewa",
        "income_source": "Usaha Mikro",
        "notes": "Usaha jajanan pasar terdampak kenaikan bahan pokok.",
        "verification": ("Sedang Diverifikasi", "Menunggu verifikasi surat keterangan domisili.", ""),
    },
    {
        "household_code": "KRT-008",
        "head_name": "Agus Salim",
        "address": "Jl. Cempaka No. 5, Desa Sukamaju",
        "rt": "005",
        "rw": "002",
        "monthly_income": 4800000,
        "family_size": 4,
        "dependents": 2,
        "employment_status": "PNS / TNI / Polri / Pensiunan",
        "house_condition": "Layak Huni",
        "house_ownership": "Milik Sendiri",
        "income_source": "Gaji Bulanan Tetap",
        "notes": "Pensiunan dengan penghasilan tetap.",
        "verification": ("Belum Diverifikasi", "", ""),
    },
]


def seed_database(db: Session) -> None:
    if db.query(Role).count() > 0:
        return

    admin_role = Role(
        role_name="Admin",
        description="Admin Desa/Kelurahan dengan akses penuh manajemen akun, data, analisis, dan laporan.",
    )
    petugas_role = Role(
        role_name="Petugas",
        description="Petugas Pendataan dan Verifikasi Lapangan.",
    )
    db.add_all([admin_role, petugas_role])
    db.flush()

    admin_user = User(
        name="Andi Pratama",
        email="andi@bansos.go.id",
        password_hash=hash_password("admin123"),
        role_id=admin_role.id,
        is_active=True,
    )
    petugas_siti = User(
        name="Siti Aminah",
        email="siti@bansos.go.id",
        password_hash=hash_password("petugas123"),
        role_id=petugas_role.id,
        is_active=True,
    )
    petugas_budi = User(
        name="Budi Santoso",
        email="budi.santoso@bansos.go.id",
        password_hash=hash_password("petugas123"),
        role_id=petugas_role.id,
        is_active=True,
    )
    petugas_rian = User(
        name="Rian Hidayat",
        email="rian.hidayat@bansos.go.id",
        password_hash=hash_password("petugas123"),
        role_id=petugas_role.id,
        is_active=False,
    )
    db.add_all([admin_user, petugas_siti, petugas_budi, petugas_rian])
    db.flush()

    program = AssistanceProgram(
        program_name="Bantuan Sosial Terpadu Desa",
        description="Program bantuan sosial umum tingkat desa/kelurahan untuk prioritas verifikasi MVP.",
        is_active=True,
    )
    db.add(program)
    db.flush()

    for idx, item in enumerate(SAMPLE_HOUSEHOLDS):
        ver_status, ver_notes, dec_reason = item["verification"]
        beneficiary = Beneficiary(
            household_code=item["household_code"],
            head_name=item["head_name"],
            address=item["address"],
            rt=item["rt"],
            rw=item["rw"],
            monthly_income=item["monthly_income"],
            family_size=item["family_size"],
            dependents=item["dependents"],
            employment_status=item["employment_status"],
            house_condition=item["house_condition"],
            house_ownership=item["house_ownership"],
            income_source=item["income_source"],
            notes=item["notes"],
            needs_reanalysis=False,
            created_by=petugas_siti.id if idx % 2 == 0 else petugas_budi.id,
        )
        db.add(beneficiary)
        db.flush()

        prediction = predict_priority(item)
        analysis = Analysis(
            beneficiary_id=beneficiary.id,
            program_id=program.id,
            model_version=prediction["model_version"],
            priority_score=prediction["priority_score"],
            priority_category=prediction["priority_category"],
            analysis_status="Selesai",
        )
        db.add(analysis)
        db.flush()

        for exp in prediction["explanations"]:
            db.add(
                Explanation(
                    analysis_id=analysis.id,
                    feature_name=exp["feature_name"],
                    feature_value=exp["feature_value"],
                    contribution_value=exp["contribution_value"],
                    explanation_text=exp["explanation_text"],
                )
            )

        db.add(
            Verification(
                beneficiary_id=beneficiary.id,
                officer_id=petugas_siti.id if idx % 2 == 0 else petugas_budi.id,
                verification_status=ver_status,
                verification_notes=ver_notes,
                decision_reason=dec_reason,
            )
        )

    db.add(
        AuditLog(
            user_id=admin_user.id,
            activity="SYSTEM_SEED",
            description="Inisialisasi data awal BansosSmart AI (akun, program bantuan, 8 data sampel, analisis SHAP).",
            metadata_json={"sample_count": len(SAMPLE_HOUSEHOLDS), "model_version": "v1.0.2"},
        )
    )
    db.commit()

