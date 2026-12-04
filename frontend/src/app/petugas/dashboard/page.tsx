"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { EmptyState, ErrorBanner, EthicalAIBanner } from "@/components/SharedUI";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { DashboardSummary } from "@/lib/types";

export default function PetugasDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const s = await apiFetch<DashboardSummary>("/dashboard/summary");
      setSummary(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat dashboard petugas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Dashboard Petugas">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Selamat datang, {user?.name}
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Portal Pendataan, Analisis Prioritas AI, dan Verifikasi Lapangan Desa/Kelurahan.
          </p>
        </div>

        <div className="flex flex-wrap gap-space-sm">
          <Link
            href="/petugas/penerima/form"
            className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary-container text-on-primary font-label-md shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Tambah Calon Penerima</span>
          </Link>
          <Link
            href="/petugas/analisis"
            className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-surface-container text-primary font-label-md"
          >
            <span className="material-symbols-outlined text-[18px]">psychology</span>
            <span>Jalankan Analisis AI</span>
          </Link>
        </div>
      </div>

      {summary && summary.needs_reanalysis_count > 0 && (
        <div className="mb-space-md p-space-md rounded-xl bg-amber-50 border border-amber-300 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-700">warning</span>
            <span className="font-body-sm">
              Terdapat <strong>{summary.needs_reanalysis_count} data calon penerima</strong> yang diubah setelah analisis terakhir dan perlu dianalisis ulang.
            </span>
          </div>
          <Link
            href="/petugas/analisis"
            className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-label-sm self-start sm:self-center"
          >
            Analisis Ulang
          </Link>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {!loading && summary && summary.total_beneficiaries === 0 ? (
        <EmptyState
          icon="groups"
          title="Belum ada data calon penerima"
          description="Mulai dengan menambahkan data calon penerima bantuan sosial."
          action={
            <Link
              href="/petugas/penerima/form"
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary font-label-md"
            >
              Tambah Data Pertama
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md mb-space-md">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <span className="font-label-md text-on-surface-variant">Total Data Terdaftar</span>
              <div className="font-display-lg text-on-surface mt-1">
                {summary?.total_beneficiaries || 0}
              </div>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <span className="font-label-md text-error">Prioritas Tinggi</span>
              <div className="font-display-lg text-error mt-1">
                {summary?.priority_counts["Tinggi"] || 0}
              </div>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <span className="font-label-md text-secondary">Belum Diverifikasi</span>
              <div className="font-display-lg text-secondary mt-1">
                {summary?.verification_counts["Belum Diverifikasi"] || 0}
              </div>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <span className="font-label-md text-emerald-700">Selesai Diverifikasi</span>
              <div className="font-display-lg text-emerald-700 mt-1">
                {summary?.verification_counts["Selesai Diverifikasi"] || 0}
              </div>
            </div>
          </div>

          <EthicalAIBanner />
        </>
      )}
    </AppShell>
  );
}
