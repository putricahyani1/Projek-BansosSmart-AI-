"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  ErrorBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, formatRupiah } from "@/lib/api";
import type { Beneficiary } from "@/lib/types";

function PetugasPenerimaContent() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Beneficiary[]>([]);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [priority, setPriority] = useState("Semua");
  const [verStatus, setVerStatus] = useState("Semua");
  const [deleteTarget, setDeleteTarget] = useState<Beneficiary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priority, verStatus]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/beneficiaries/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus data.");
    }
  };

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Data Calon Penerima">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Manajemen Data Calon Penerima
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Tambah, perbarui, dan pantau kelengkapan data sosial ekonomi masyarakat.
          </p>
        </div>

        <Link
          href="/petugas/penerima/form"
          className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary-container text-on-primary font-label-md shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          <span>Tambah Calon Penerima</span>
        </Link>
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
            placeholder="Cari kode keluarga atau nama kepala keluarga..."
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
          <option value="Semua">Semua Verifikasi</option>
          <option value="Belum Diverifikasi">Belum Diverifikasi</option>
          <option value="Sedang Diverifikasi">Sedang Diverifikasi</option>
          <option value="Selesai Diverifikasi">Selesai Diverifikasi</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Belum ada data calon penerima"
          description="Tambahkan data calon penerima baru untuk mulai pendataan."
        />
      ) : (
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
                <tr>
                  <th className="p-space-md">Kode</th>
                  <th className="p-space-md">Kepala Keluarga</th>
                  <th className="p-space-md">Penghasilan</th>
                  <th className="p-space-md">Prioritas AI</th>
                  <th className="p-space-md">Verifikasi</th>
                  <th className="p-space-md text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 font-body-sm">
                {items.map((b) => (
                  <tr key={b.id} className="hover:bg-surface-container-low/40">
                    <td className="p-space-md">
                      <div className="font-label-md text-primary">{b.household_code}</div>
                      {b.needs_reanalysis && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-label-sm text-[10px]">
                          Perlu Analisis Ulang
                        </span>
                      )}
                    </td>
                    <td className="p-space-md">
                      <div className="font-medium">{b.head_name}</div>
                      <div className="text-outline text-xs">
                        RT {b.rt}/RW {b.rw} • Tanggungan: {b.dependents}
                      </div>
                    </td>
                    <td className="p-space-md">{formatRupiah(b.monthly_income)}</td>
                    <td className="p-space-md">
                      <PriorityBadge category={b.latest_analysis?.priority_category} />
                    </td>
                    <td className="p-space-md">
                      <VerificationBadge status={b.latest_verification?.verification_status} />
                    </td>
                    <td className="p-space-md text-right">
                      <div className="inline-flex gap-1.5">
                        <Link
                          href={`/petugas/penerima/${b.id}`}
                          className="px-2.5 py-1 rounded bg-surface-container text-primary font-label-sm"
                        >
                          Detail
                        </Link>
                        <Link
                          href={`/petugas/penerima/form?id=${b.id}`}
                          className="px-2.5 py-1 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm"
                        >
                          Ubah
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b)}
                          className="px-2.5 py-1 rounded bg-error-container text-on-error-container font-label-sm"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-xl">
            <h2 className="font-headline-md text-error">Konfirmasi Hapus Data</h2>
            <p className="font-body-sm text-on-surface-variant mt-2">
              Apakah Anda yakin ingin menghapus data{" "}
              <strong>
                {deleteTarget.household_code} ({deleteTarget.head_name})
              </strong>
              ? Tindakan ini juga akan menghapus riwayat analisis terkait dan dicatat di log audit.
            </p>
            <div className="mt-space-lg flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 h-9 rounded-lg bg-surface-container font-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 h-9 rounded-lg bg-error text-on-error font-label-md"
              >
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function PetugasPenerimaPage() {
  return (
    <Suspense fallback={<div className="p-8">Memuat data...</div>}>
      <PetugasPenerimaContent />
    </Suspense>
  );
}
