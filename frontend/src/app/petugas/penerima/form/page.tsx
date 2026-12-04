"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ApiError, apiFetch, formatRupiah } from "@/lib/api";
import type { Beneficiary } from "@/lib/types";

const EMPLOYMENT_OPTIONS = [
  "Tidak Bekerja",
  "Buruh Harian / Tidak Tetap",
  "Petani / Nelayan Kecil",
  "Pedagang Kecil / UMKM",
  "Karyawan Swasta",
  "PNS / TNI / Polri / Pensiunan",
];

const HOUSE_CONDITION_OPTIONS = [
  "Tidak Layak Huni",
  "Kurang Layak",
  "Cukup Layak",
  "Layak Huni",
];

const HOUSE_OWNERSHIP_OPTIONS = [
  "Menumpang / Bebas Sewa",
  "Kontrak / Sewa",
  "Milik Sendiri",
];

const INCOME_SOURCE_OPTIONS = [
  "Tidak Ada Penghasilan Tetap",
  "Bantuan Keluarga / Sosial",
  "Upah Harian",
  "Usaha Mikro",
  "Gaji Bulanan Tetap",
];

function PenerimaFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");

  const [householdCode, setHouseholdCode] = useState("");
  const [headName, setHeadName] = useState("");
  const [address, setAddress] = useState("");
  const [rt, setRt] = useState("001");
  const [rw, setRw] = useState("001");
  const [monthlyIncome, setMonthlyIncome] = useState("800000");
  const [familySize, setFamilySize] = useState("4");
  const [dependents, setDependents] = useState("2");
  const [employmentStatus, setEmploymentStatus] = useState(EMPLOYMENT_OPTIONS[1]);
  const [houseCondition, setHouseCondition] = useState(HOUSE_CONDITION_OPTIONS[1]);
  const [houseOwnership, setHouseOwnership] = useState(HOUSE_OWNERSHIP_OPTIONS[1]);
  const [incomeSource, setIncomeSource] = useState(INCOME_SOURCE_OPTIONS[2]);
  const [notes, setNotes] = useState("");

  const [error, setError] = useState("");
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!editId) return;
    apiFetch<Beneficiary>(`/beneficiaries/${editId}`)
      .then((b) => {
        setHouseholdCode(b.household_code);
        setHeadName(b.head_name);
        setAddress(b.address);
        setRt(b.rt);
        setRw(b.rw);
        setMonthlyIncome(String(b.monthly_income));
        setFamilySize(String(b.family_size));
        setDependents(String(b.dependents));
        setEmploymentStatus(b.employment_status);
        setHouseCondition(b.house_condition);
        setHouseOwnership(b.house_ownership);
        setIncomeSource(b.income_source);
        setNotes(b.notes);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat data."));
  }, [editId]);

  const submitForm = async (forceSave = false) => {
    setError("");
    setDupWarning(null);
    if (!householdCode.trim() || !headName.trim() || !address.trim()) {
      setError("Kode keluarga, nama kepala keluarga, dan alamat wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      if (editId) {
        await apiFetch(`/beneficiaries/${editId}`, {
          method: "PUT",
          body: JSON.stringify({
            head_name: headName,
            address,
            rt,
            rw,
            monthly_income: Number(monthlyIncome),
            family_size: Number(familySize),
            dependents: Number(dependents),
            employment_status: employmentStatus,
            house_condition: houseCondition,
            house_ownership: houseOwnership,
            income_source: incomeSource,
            notes,
          }),
        });
      } else {
        await apiFetch("/beneficiaries", {
          method: "POST",
          body: JSON.stringify({
            household_code: householdCode,
            head_name: headName,
            address,
            rt,
            rw,
            monthly_income: Number(monthlyIncome),
            family_size: Number(familySize),
            dependents: Number(dependents),
            employment_status: employmentStatus,
            house_condition: houseCondition,
            house_ownership: houseOwnership,
            income_source: incomeSource,
            notes,
            force_save: forceSave,
          }),
        });
      }
      router.push("/petugas/penerima");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const detail = err.detail as { code?: string; message?: string } | string;
        if (typeof detail === "object" && detail?.code === "DUPLICATE_SUSPECTED") {
          setDupWarning(detail.message || err.message);
        } else {
          setError(err.message);
        }
      } else {
        setError(err instanceof Error ? err.message : "Gagal menyimpan data.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const incomeNum = Number(monthlyIncome) || 0;
  const famNum = Math.max(1, Number(familySize) || 1);
  const perCapita = incomeNum / famNum;
  const filledCount = [householdCode, headName, address, rt, rw].filter((v) =>
    v.trim()
  ).length;

  return (
    <AppShell
      allowedRole="Petugas"
      breadcrumb={editId ? "Ubah Calon Penerima" : "Tambah Calon Penerima"}
    >
      <div className="flex items-center justify-between mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            {editId ? `Ubah Data ${householdCode}` : "Formulir Calon Penerima Baru"}
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Gunakan kode internal (`KRT-xxx`) untuk menjaga privasi. Sistem memeriksa kelengkapan dan indikasi data ganda.
          </p>
        </div>
        <Link
          href="/petugas/penerima"
          className="px-4 h-10 rounded-lg bg-surface-container flex items-center font-label-md"
        >
          Kembali
        </Link>
      </div>

      {error && (
        <div className="mb-space-md p-space-md rounded-xl bg-error-container text-on-error-container font-body-sm">
          {error}
        </div>
      )}

      {dupWarning && (
        <div className="mb-space-md p-space-md rounded-xl bg-amber-50 border border-amber-300 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-amber-700">warning</span>
            <span className="font-body-sm">{dupWarning}</span>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDupWarning(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-label-sm"
            >
              Periksa Ulang
            </button>
            <button
              type="button"
              onClick={() => submitForm(true)}
              className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-label-sm"
            >
              Tetap Simpan
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitForm(false);
          }}
          className="xl:col-span-8 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <div>
              <label className="block font-label-md mb-1">Kode Keluarga Internal *</label>
              <input
                type="text"
                disabled={Boolean(editId)}
                value={householdCode}
                onChange={(e) => setHouseholdCode(e.target.value.toUpperCase())}
                placeholder="Contoh: KRT-009"
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant disabled:opacity-60"
                required
              />
            </div>
            <div>
              <label className="block font-label-md mb-1">Nama Kepala Keluarga *</label>
              <input
                type="text"
                value={headName}
                onChange={(e) => setHeadName(e.target.value)}
                placeholder="Nama lengkap"
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-label-md mb-1">Alamat Lengkap *</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Jalan, dusun, nomor rumah"
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md">
            <div>
              <label className="block font-label-md mb-1">RT *</label>
              <input
                type="text"
                value={rt}
                onChange={(e) => setRt(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                required
              />
            </div>
            <div>
              <label className="block font-label-md mb-1">RW *</label>
              <input
                type="text"
                value={rw}
                onChange={(e) => setRw(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                required
              />
            </div>
            <div>
              <label className="block font-label-md mb-1">Anggota Keluarga *</label>
              <input
                type="number"
                min={1}
                value={familySize}
                onChange={(e) => setFamilySize(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                required
              />
            </div>
            <div>
              <label className="block font-label-md mb-1">Jumlah Tanggungan *</label>
              <input
                type="number"
                min={0}
                value={dependents}
                onChange={(e) => setDependents(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <div>
              <label className="block font-label-md mb-1">Penghasilan Bulanan (Rp) *</label>
              <input
                type="number"
                min={0}
                step={50000}
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                required
              />
            </div>
            <div>
              <label className="block font-label-md mb-1">Status Pekerjaan *</label>
              <select
                value={employmentStatus}
                onChange={(e) => setEmploymentStatus(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
              >
                {EMPLOYMENT_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
            <div>
              <label className="block font-label-md mb-1">Kondisi Rumah *</label>
              <select
                value={houseCondition}
                onChange={(e) => setHouseCondition(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
              >
                {HOUSE_CONDITION_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label-md mb-1">Kepemilikan Rumah *</label>
              <select
                value={houseOwnership}
                onChange={(e) => setHouseOwnership(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
              >
                {HOUSE_OWNERSHIP_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label-md mb-1">Sumber Penghasilan</label>
              <select
                value={incomeSource}
                onChange={(e) => setIncomeSource(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
              >
                {INCOME_SOURCE_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-label-md mb-1">Keterangan Tambahan</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan kondisi lapangan (opsional)"
              className="w-full p-3 rounded-lg bg-surface-container-low border border-outline-variant"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 h-11 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-lg disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : editId ? "Simpan Perubahan" : "Simpan Data"}
            </button>
          </div>
        </form>

        <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm h-fit flex flex-col gap-space-md">
          <div className="flex items-center gap-2 text-primary font-headline-sm">
            <span className="material-symbols-outlined">fact_check</span>
            <span>AI Live Readiness Inspector</span>
          </div>

          <div className="p-space-md rounded-lg bg-surface-container-low">
            <div className="flex justify-between font-label-sm mb-1">
              <span>Kelengkapan Kolom Identitas</span>
              <span>{filledCount} / 5</span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full bg-secondary"
                style={{ width: `${(filledCount / 5) * 100}%` }}
              />
            </div>
          </div>

          <div className="p-space-md rounded-lg bg-surface-container-low flex flex-col gap-2 font-body-sm">
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Estimasi per Kapita</span>
              <strong>{formatRupiah(perCapita)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Indikator Kerentanan Awal</span>
              <span className="font-semibold text-primary">
                {perCapita < 450000 || houseCondition === "Tidak Layak Huni"
                  ? "Tinggi (Perlu Analisis)"
                  : perCapita < 1000000
                  ? "Menengah"
                  : "Relatif Stabil"}
              </span>
            </div>
          </div>

          <p className="font-body-sm text-outline">
            Skor resmi hanya dihitung oleh model Random Forest + SHAP setelah data disimpan dan dianalisis pada menu <strong>Analisis AI</strong>.
          </p>
        </div>
      </div>
    </AppShell>
  );
}

export default function PetugasPenerimaFormPage() {
  return (
    <Suspense fallback={<div className="p-8">Memuat formulir...</div>}>
      <PenerimaFormContent />
    </Suspense>
  );
}
