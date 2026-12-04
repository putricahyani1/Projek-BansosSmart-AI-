"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  AIScoreGauge,
  ErrorBanner,
  EthicalAIBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, formatDateTime, formatRupiah } from "@/lib/api";
import type { Beneficiary, Verification } from "@/lib/types";

export default function PetugasVerifikasiPage() {
  const [items, setItems] = useState<Beneficiary[]>([]);
  const [selected, setSelected] = useState<Beneficiary | null>(null);
  const [history, setHistory] = useState<Verification[]>([]);

  const [statusVal, setStatusVal] = useState<
    "Belum Diverifikasi" | "Sedang Diverifikasi" | "Selesai Diverifikasi"
  >("Sedang Diverifikasi");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const loadList = async (keepId?: string) => {
    setError("");
    try {
      const data = await apiFetch<Beneficiary[]>("/beneficiaries");
      data.sort(
        (a, b) =>
          (b.latest_analysis?.priority_score ?? -1) -
          (a.latest_analysis?.priority_score ?? -1)
      );
      setItems(data);
      const target = keepId
        ? data.find((d) => d.id === keepId) || data[0]
        : data[0];
      if (target) selectItem(target);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat daftar verifikasi.");
    }
  };

  const selectItem = (b: Beneficiary) => {
    setSelected(b);
    setStatusVal(
      b.latest_verification?.verification_status || "Belum Diverifikasi"
    );
    setNotes(b.latest_verification?.verification_notes || "");
    setReason(b.latest_verification?.decision_reason || "");
    apiFetch<Verification[]>(`/verifications/${b.id}`)
      .then(setHistory)
      .catch(() => setHistory([]));
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setToast("");
    setError("");
    try {
      await apiFetch("/verifications", {
        method: "POST",
        body: JSON.stringify({
          beneficiary_id: selected.id,
          verification_status: statusVal,
          verification_notes: notes,
          decision_reason: reason,
        }),
      });
      setToast(
        `Verifikasi ${selected.household_code} berhasil disimpan (Model ML tidak diubah otomatis - FR-58).`
      );
      await loadList(selected.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan verifikasi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Verifikasi Lapangan">
      <div className="mb-space-md">
        <h1 className="font-headline-lg text-headline-lg text-on-surface">
          Verifikasi Faktual Lapangan
        </h1>
        <p className="font-body-sm text-on-surface-variant">
          Tindak lanjuti rekomendasi urutan prioritas AI dengan pencatatan hasil pemeriksaan langsung oleh petugas.
        </p>
      </div>

      <div className="mb-space-md">
        <EthicalAIBanner compact />
      </div>

      {toast && (
        <div className="mb-space-md p-space-md rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-body-sm">
          {toast}
        </div>
      )}
      {error && <ErrorBanner message={error} onRetry={() => loadList()} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-2 max-h-[75vh] overflow-y-auto">
          <div className="font-label-md text-on-surface-variant mb-1">
            Daftar Calon Penerima (Urut Prioritas AI)
          </div>
          {items.map((b) => {
            const active = selected?.id === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => selectItem(b)}
                className={`w-full text-left p-space-md rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  active
                    ? "bg-surface-container-high border-primary/40"
                    : "bg-surface-container-low/60 border-transparent hover:bg-surface-container-low"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-label-sm text-primary">{b.household_code}</div>
                  <div className="font-headline-sm text-on-surface truncate">
                    {b.head_name}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <PriorityBadge category={b.latest_analysis?.priority_category} />
                    <VerificationBadge
                      status={b.latest_verification?.verification_status}
                    />
                  </div>
                </div>
                {b.latest_analysis && (
                  <AIScoreGauge
                    score={b.latest_analysis.priority_score}
                    category={b.latest_analysis.priority_category}
                    size={62}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 flex flex-col gap-space-md">
          {selected && (
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <div className="flex items-start justify-between pb-3 border-b border-outline-variant/30">
                <div>
                  <span className="font-label-sm text-primary">
                    {selected.household_code}
                  </span>
                  <h2 className="font-headline-md text-on-surface">
                    {selected.head_name}
                  </h2>
                  <p className="font-body-sm text-on-surface-variant">
                    {selected.address} • Penghasilan:{" "}
                    {formatRupiah(selected.monthly_income)}
                  </p>
                </div>
                {selected.latest_analysis && (
                  <AIScoreGauge
                    score={selected.latest_analysis.priority_score}
                    category={selected.latest_analysis.priority_category}
                    size={76}
                  />
                )}
              </div>

              <form onSubmit={handleSave} className="mt-space-md flex flex-col gap-space-md">
                <div>
                  <label className="block font-label-md mb-1">
                    Status Verifikasi Lapangan
                  </label>
                  <select
                    value={statusVal}
                    onChange={(e) =>
                      setStatusVal(
                        e.target.value as
                          | "Belum Diverifikasi"
                          | "Sedang Diverifikasi"
                          | "Selesai Diverifikasi"
                      )
                    }
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                  >
                    <option value="Belum Diverifikasi">Belum Diverifikasi</option>
                    <option value="Sedang Diverifikasi">Sedang Diverifikasi</option>
                    <option value="Selesai Diverifikasi">Selesai Diverifikasi</option>
                  </select>
                </div>

                <div>
                  <label className="block font-label-md mb-1">
                    Catatan Pemeriksaan Lapangan
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catat kondisi faktual yang ditemukan saat survei..."
                    className="w-full p-3 rounded-lg bg-surface-container-low border border-outline-variant"
                  />
                </div>

                <div>
                  <label className="block font-label-md mb-1">
                    Alasan Jika Hasil Berbeda dari Rekomendasi AI (FR-56)
                  </label>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Isi jika keputusan/penilaian petugas berbeda dengan skor prioritas AI..."
                    className="w-full p-3 rounded-lg bg-surface-container-low border border-outline-variant"
                  />
                </div>

                <div className="p-3 rounded-lg bg-surface-container-low font-body-sm text-on-surface-variant flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[18px]">
                    info
                  </span>
                  <span>
                    Catatan FR-58: Menyimpan verifikasi tidak mengubah bobot atau prediksi model Machine Learning secara otomatis.
                  </span>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-md disabled:opacity-50"
                  >
                    {saving ? "Menyimpan..." : "Simpan Hasil Verifikasi"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
            <h3 className="font-headline-sm text-on-surface mb-3">
              Riwayat Perubahan Status Verifikasi
            </h3>
            <div className="flex flex-col gap-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-lg bg-surface-container-low font-body-sm"
                >
                  <div className="flex items-center justify-between">
                    <VerificationBadge status={h.verification_status} />
                    <span className="text-xs text-outline">
                      {h.officer_name} • {formatDateTime(h.verified_at)}
                    </span>
                  </div>
                  {h.verification_notes && (
                    <div className="mt-1 text-on-surface-variant">
                      {h.verification_notes}
                    </div>
                  )}
                  {h.decision_reason && (
                    <div className="mt-1 text-primary font-medium">
                      Alasan Perbedaan: {h.decision_reason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
