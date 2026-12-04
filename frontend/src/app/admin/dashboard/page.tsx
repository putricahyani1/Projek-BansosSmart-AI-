"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { AppShell } from "@/components/AppShell";
import { EmptyState, ErrorBanner } from "@/components/SharedUI";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { DashboardSummary, ModelInfo } from "@/lib/types";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [s, m] = await Promise.all([
        apiFetch<DashboardSummary>("/dashboard/summary"),
        apiFetch<ModelInfo>("/analyses/model-info").catch(() => null),
      ]);
      setSummary(s);
      setModelInfo(m);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat ringkasan dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const total = summary?.total_beneficiaries || 0;
  const tinggi = summary?.priority_counts["Tinggi"] || 0;
  const sedang = summary?.priority_counts["Sedang"] || 0;
  const rendah = summary?.priority_counts["Rendah"] || 0;

  const vBelum = summary?.verification_counts["Belum Diverifikasi"] || 0;
  const vSedang = summary?.verification_counts["Sedang Diverifikasi"] || 0;
  const vSelesai = summary?.verification_counts["Selesai Diverifikasi"] || 0;
  const vTotal = Math.max(1, vBelum + vSedang + vSelesai);
  const pctSelesai = ((vSelesai / vTotal) * 100).toFixed(1);

  const donutData = [
    { name: "Prioritas Tinggi", value: tinggi, color: "#ba1a1a" },
    { name: "Prioritas Sedang", value: sedang, color: "#d97706" },
    { name: "Prioritas Rendah", value: rendah, color: "#059669" },
  ].filter((d) => d.value > 0);

  return (
    <AppShell allowedRole="Admin" breadcrumb="Ringkasan Dashboard">
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md pb-space-md">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              Selamat datang, {user?.name} (Admin)
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-label-sm">
              <span className="material-symbols-outlined text-[15px]">verified_user</span>
              Admin Sistem Utama
            </span>
          </div>
          <p className="font-body-sm text-on-surface-variant">
            Ringkasan kondisi data calon penerima, distribusi prioritas AI, dan progres verifikasi lapangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-space-sm">
          <Link
            href="/admin/penerima"
            className="inline-flex items-center gap-2 px-space-md h-10 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-md transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">group</span>
            <span>Lihat Data Calon Penerima</span>
          </Link>
          <Link
            href="/admin/analisis"
            className="inline-flex items-center gap-2 px-space-md h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-md transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
            <span>Lihat Hasil Analisis AI</span>
          </Link>
          <Link
            href="/admin/laporan"
            className="inline-flex items-center gap-2 px-space-md h-10 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant font-label-md transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Unduh Laporan</span>
          </Link>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {!loading && summary && total === 0 ? (
        <EmptyState
          icon="folder_open"
          title="Belum ada data untuk ditampilkan"
          description="Belum terdapat data calon penerima di sistem. Petugas dapat menambahkan data terlebih dahulu agar dashboard dan analisis AI terisi."
        />
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-label-md text-on-surface-variant">
                    Total Calon Penerima
                  </span>
                  <div className="font-display-lg text-display-lg text-on-surface mt-1">
                    {total}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[26px]">groups</span>
                </div>
              </div>
              <div className="mt-space-md text-body-sm text-on-surface-variant">
                Terdaftar menggunakan kode keluarga internal
              </div>
            </div>

            <div className="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-1 bg-error" />
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-label-md text-on-surface-variant">
                      Prioritas Tinggi
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm">
                      Mendesak
                    </span>
                  </div>
                  <div className="font-display-lg text-display-lg text-error mt-1">
                    {tinggi}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-error-container text-error flex items-center justify-center">
                  <span className="material-symbols-outlined text-[26px]">emergency</span>
                </div>
              </div>
              <div className="mt-space-md text-body-sm text-error font-medium">
                {total ? ((tinggi / total) * 100).toFixed(1) : "0.0"}% dari total data
              </div>
            </div>

            <div className="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-label-md text-on-surface-variant">
                      Prioritas Sedang
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-label-sm">
                      Evaluasi
                    </span>
                  </div>
                  <div className="font-display-lg text-display-lg text-amber-700 mt-1">
                    {sedang}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[26px]">fact_check</span>
                </div>
              </div>
              <div className="mt-space-md text-body-sm text-amber-800 font-medium">
                {total ? ((sedang / total) * 100).toFixed(1) : "0.0"}% dari total data
              </div>
            </div>

            <div className="relative overflow-hidden bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
              <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-label-md text-on-surface-variant">
                      Prioritas Rendah
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-label-sm">
                      Stabil
                    </span>
                  </div>
                  <div className="font-display-lg text-display-lg text-emerald-700 mt-1">
                    {rendah}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[26px]">task_alt</span>
                </div>
              </div>
              <div className="mt-space-md text-body-sm text-emerald-800 font-medium">
                {total ? ((rendah / total) * 100).toFixed(1) : "0.0"}% dari total data
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md mt-space-md">
            <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-space-sm">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[22px]">
                      assignment_turned_in
                    </span>
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">
                      Status Verifikasi Data Lapangan
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-surface-container text-on-surface-variant font-label-sm">
                    Data Terkini
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm mt-space-md">
                  <div className="bg-surface-container-low p-space-md rounded-lg">
                    <span className="font-label-sm text-on-surface-variant">
                      Belum Diverifikasi
                    </span>
                    <div className="font-headline-md text-on-surface mt-1">
                      {vBelum} <span className="font-label-sm text-outline">data</span>
                    </div>
                  </div>
                  <div className="bg-surface-container-low p-space-md rounded-lg">
                    <span className="font-label-sm text-secondary font-medium">
                      Sedang Diverifikasi
                    </span>
                    <div className="font-headline-md text-secondary mt-1">
                      {vSedang} <span className="font-label-sm text-secondary">data</span>
                    </div>
                  </div>
                  <div className="bg-surface-container-low p-space-md rounded-lg">
                    <span className="font-label-sm text-emerald-700 font-medium">
                      Selesai Diverifikasi
                    </span>
                    <div className="font-headline-md text-emerald-700 mt-1">
                      {vSelesai} <span className="font-label-sm text-emerald-700">data</span>
                    </div>
                  </div>
                </div>

                <div className="mt-space-lg">
                  <div className="flex justify-between font-label-sm text-on-surface-variant mb-1.5">
                    <span>Kemajuan Validasi Total</span>
                    <span className="font-semibold text-on-surface">
                      {pctSelesai}% Selesai
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-surface-container flex overflow-hidden">
                    <div
                      className="bg-outline-variant h-full"
                      style={{ width: `${(vBelum / vTotal) * 100}%` }}
                    />
                    <div
                      className="bg-secondary-container h-full"
                      style={{ width: `${(vSedang / vTotal) * 100}%` }}
                    />
                    <div
                      className="bg-emerald-500 h-full"
                      style={{ width: `${(vSelesai / vTotal) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  donut_large
                </span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">
                  Distribusi Prioritas AI
                </h2>
              </div>

              <div className="h-48 w-full relative">
                {donutData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {donutData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-body-sm text-outline">
                    Belum ada hasil analisis AI.
                  </div>
                )}
              </div>

              <div className="p-space-sm rounded-lg bg-surface-container-low font-body-sm text-on-surface-variant">
                <strong className="text-primary">AI Insight:</strong> Terdapat{" "}
                <strong>{tinggi} keluarga</strong> pada kategori Prioritas Tinggi yang
                disarankan untuk didahulukan dalam jadwal survei faktual petugas.
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-space-md mt-space-md">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <h3 className="font-headline-sm text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  psychology
                </span>
                Analisis Terakhir AI
              </h3>
              <div className="mt-space-md flex flex-col gap-2 font-body-sm text-on-surface-variant">
                <div className="flex justify-between">
                  <span>Versi Model</span>
                  <span className="font-semibold text-primary">
                    {summary?.latest_analysis.model_version || "v1.0.2"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Data Teranalisis</span>
                  <span className="font-semibold text-on-surface">
                    {summary?.latest_analysis.analyzed_total || 0} / {total}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Waktu Eksekusi</span>
                  <span className="font-semibold text-on-surface">
                    {formatDateTime(summary?.latest_analysis.last_run_at)}
                  </span>
                </div>
                {modelInfo?.primary_metrics && (
                  <div className="mt-2 pt-2 border-t border-outline-variant/30 flex justify-between">
                    <span>F1-Score Uji (RF)</span>
                    <span className="font-semibold text-emerald-700">
                      {(modelInfo.primary_metrics.f1_score * 100).toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-sm text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[20px]">
                    badge
                  </span>
                  Ringkasan Akun Petugas
                </h3>
                <Link
                  href="/admin/petugas"
                  className="font-label-sm text-primary hover:underline"
                >
                  Kelola
                </Link>
              </div>
              <div className="mt-space-md grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-surface-container-low">
                  <div className="font-headline-md text-on-surface">
                    {summary?.officers_summary.total || 0}
                  </div>
                  <div className="font-label-sm text-outline">Total</div>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50">
                  <div className="font-headline-md text-emerald-700">
                    {summary?.officers_summary.active || 0}
                  </div>
                  <div className="font-label-sm text-emerald-700">Aktif</div>
                </div>
                <div className="p-2 rounded-lg bg-error-container/50">
                  <div className="font-headline-md text-error">
                    {summary?.officers_summary.inactive || 0}
                  </div>
                  <div className="font-label-sm text-error">Nonaktif</div>
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-sm text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-tertiary text-[20px]">
                    history
                  </span>
                  Log Aktivitas Terbaru
                </h3>
                <Link
                  href="/admin/log-aktivitas"
                  className="font-label-sm text-primary hover:underline"
                >
                  Semua
                </Link>
              </div>
              <div className="mt-space-sm flex flex-col gap-2">
                {(summary?.recent_logs || []).slice(0, 3).map((log) => (
                  <div
                    key={log.id}
                    className="p-2 rounded-lg bg-surface-container-low text-body-sm"
                  >
                    <div className="font-label-sm text-primary">{log.activity}</div>
                    <div className="text-on-surface-variant truncate">
                      {log.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </AppShell>
  );
}
