"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import {
  AIScoreGauge,
  EmptyState,
  ErrorBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, formatDateTime, formatRupiah } from "@/lib/api";
import type { Beneficiary } from "@/lib/types";

function AdminPenerimaContent() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Beneficiary[]>([]);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [priority, setPriority] = useState("Semua");
  const [verStatus, setVerStatus] = useState("Semua");
  const [selected, setSelected] = useState<Beneficiary | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const pageSize = 8;

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (priority !== "Semua") qs.set("priority", priority);
      if (verStatus !== "Semua") qs.set("verification_status", verStatus);
      const data = await apiFetch<Beneficiary[]>(`/beneficiaries?${qs.toString()}`);
      setItems(data);
      setPage(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data calon penerima.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priority, verStatus]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const paged = items.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AppShell allowedRole="Admin" breadcrumb="Data Calon Penerima">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Data Calon Penerima Bantuan Sosial
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Pantau seluruh data rumah tangga (berbasis kode internal) beserta status analisis dan verifikasi.
          </p>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col lg:flex-row gap-space-sm mb-space-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="flex-1 flex gap-2"
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode keluarga (KRT-001) atau nama..."
            className="flex-1 h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
          />
          <button
            type="submit"
            className="px-4 h-10 rounded-lg bg-primary-container text-on-primary font-label-md"
          >
            Cari
          </button>
        </form>

        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
        >
          <option value="Semua">Semua Prioritas</option>
          <option value="Tinggi">Prioritas Tinggi</option>
          <option value="Sedang">Prioritas Sedang</option>
          <option value="Rendah">Prioritas Rendah</option>
        </select>

        <select
          value={verStatus}
          onChange={(e) => setVerStatus(e.target.value)}
          className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
        >
          <option value="Semua">Semua Status Verifikasi</option>
          <option value="Belum Diverifikasi">Belum Diverifikasi</option>
          <option value="Sedang Diverifikasi">Sedang Diverifikasi</option>
          <option value="Selesai Diverifikasi">Selesai Diverifikasi</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Data calon penerima tidak ditemukan"
          description="Coba ubah kata kunci pencarian atau filter prioritas."
        />
      ) : (
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
                <tr>
                  <th className="p-space-md">Kode</th>
                  <th className="p-space-md">Kepala Keluarga</th>
                  <th className="p-space-md">Wilayah</th>
                  <th className="p-space-md">Penghasilan</th>
                  <th className="p-space-md">Skor AI</th>
                  <th className="p-space-md">Prioritas</th>
                  <th className="p-space-md">Verifikasi</th>
                  <th className="p-space-md text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 font-body-sm">
                {paged.map((b) => (
                  <tr key={b.id} className="hover:bg-surface-container-low/50">
                    <td className="p-space-md font-label-md text-primary">
                      {b.household_code}
                    </td>
                    <td className="p-space-md font-medium">{b.head_name}</td>
                    <td className="p-space-md text-on-surface-variant">
                      RT {b.rt}/RW {b.rw}
                    </td>
                    <td className="p-space-md">{formatRupiah(b.monthly_income)}</td>
                    <td className="p-space-md font-semibold">
                      {b.latest_analysis
                        ? b.latest_analysis.priority_score.toFixed(1)
                        : "-"}
                    </td>
                    <td className="p-space-md">
                      <PriorityBadge category={b.latest_analysis?.priority_category} />
                    </td>
                    <td className="p-space-md">
                      <VerificationBadge
                        status={b.latest_verification?.verification_status}
                      />
                    </td>
                    <td className="p-space-md text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(b)}
                        className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-sm"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-space-md border-t border-outline-variant/30 flex items-center justify-between font-body-sm text-on-surface-variant">
            <span>
              Menampilkan {paged.length} dari {items.length} data
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded bg-surface-container disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="px-2 py-1">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded bg-surface-container disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-space-lg shadow-xl">
            <div className="flex items-start justify-between border-b border-outline-variant/40 pb-3">
              <div>
                <span className="font-label-sm text-primary">
                  {selected.household_code}
                </span>
                <h2 className="font-headline-md text-on-surface">
                  {selected.head_name}
                </h2>
                <p className="font-body-sm text-on-surface-variant">
                  {selected.address} (RT {selected.rt}/RW {selected.rw})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md mt-space-md">
              <div className="p-space-md rounded-xl bg-surface-container-low flex flex-col gap-1.5 font-body-sm">
                <div className="font-label-md text-primary mb-1">
                  Profil Sosial Ekonomi
                </div>
                <div>Penghasilan: {formatRupiah(selected.monthly_income)}</div>
                <div>Anggota Keluarga: {selected.family_size} orang</div>
                <div>Tanggungan: {selected.dependents} orang</div>
                <div>Pekerjaan: {selected.employment_status}</div>
                <div>Kondisi Rumah: {selected.house_condition}</div>
                <div>Kepemilikan: {selected.house_ownership}</div>
              </div>

              <div className="p-space-md rounded-xl bg-surface-container-low flex flex-col items-center justify-center text-center gap-2">
                {selected.latest_analysis ? (
                  <>
                    <AIScoreGauge
                      score={selected.latest_analysis.priority_score}
                      category={selected.latest_analysis.priority_category}
                    />
                    <PriorityBadge
                      category={selected.latest_analysis.priority_category}
                    />
                    <span className="font-label-sm text-outline">
                      Model {selected.latest_analysis.model_version}
                    </span>
                  </>
                ) : (
                  <span className="font-body-sm text-outline">
                    Belum ada hasil analisis AI.
                  </span>
                )}
              </div>
            </div>

            {selected.latest_analysis && (
              <div className="mt-space-md">
                <h3 className="font-label-md text-on-surface mb-2">
                  Faktor Kontribusi SHAP Teratas
                </h3>
                <div className="flex flex-col gap-2">
                  {selected.latest_analysis.explanations.slice(0, 4).map((e) => (
                    <div
                      key={e.id}
                      className="p-2.5 rounded-lg bg-surface-container-low font-body-sm flex justify-between gap-3"
                    >
                      <span>{e.explanation_text}</span>
                      <span
                        className={`font-label-sm shrink-0 ${
                          e.contribution_value >= 0 ? "text-error" : "text-emerald-700"
                        }`}
                      >
                        {e.contribution_value >= 0 ? "+" : ""}
                        {e.contribution_value.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-space-md pt-3 border-t border-outline-variant/40 font-body-sm text-on-surface-variant flex justify-between">
              <span>Diperbarui: {formatDateTime(selected.updated_at)}</span>
              <VerificationBadge
                status={selected.latest_verification?.verification_status}
              />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function AdminPenerimaPage() {
  return (
    <Suspense fallback={<div className="p-8">Memuat data...</div>}>
      <AdminPenerimaContent />
    </Suspense>
  );
}
