"use client";

import React, { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  ErrorBanner,
  EthicalAIBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, downloadReportFile, formatRupiah } from "@/lib/api";
import type { Beneficiary } from "@/lib/types";

export default function AdminLaporanPage() {
  const [items, setItems] = useState<Beneficiary[]>([]);
  const [priority, setPriority] = useState("Semua");
  const [verStatus, setVerStatus] = useState("Semua");
  const [period, setPeriod] = useState("Semua");
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadReport = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (priority !== "Semua") qs.set("priority", priority);
      if (verStatus !== "Semua") qs.set("verification_status", verStatus);
      if (period !== "Semua") qs.set("period", period);
      const res = await apiFetch<{ items: Beneficiary[] }>(`/reports?${qs.toString()}`);
      setItems(res.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat laporan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priority, verStatus, period]);

  const handleExport = async (fmt: "pdf" | "excel") => {
    setExporting(fmt);
    setError("");
    try {
      await downloadReportFile(fmt, {
        priority,
        verification_status: verStatus,
        period,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : `Gagal mengekspor ${fmt.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  const vCounts = {
    Belum: items.filter(
      (i) => !i.latest_verification || i.latest_verification.verification_status === "Belum Diverifikasi"
    ).length,
    Sedang: items.filter(
      (i) => i.latest_verification?.verification_status === "Sedang Diverifikasi"
    ).length,
    Selesai: items.filter(
      (i) => i.latest_verification?.verification_status === "Selesai Diverifikasi"
    ).length,
  };

  const donutData = [
    { name: "Belum Diverifikasi", value: vCounts.Belum, color: "#94a3b8" },
    { name: "Sedang Diverifikasi", value: vCounts.Sedang, color: "#006591" },
    { name: "Selesai Diverifikasi", value: vCounts.Selesai, color: "#059669" },
  ].filter((d) => d.value > 0);

  return (
    <AppShell allowedRole="Admin" breadcrumb="Laporan & Rekapitulasi">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Laporan Rekapitulasi Data &amp; Analisis AI
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Ekspor laporan prioritas verifikasi dan status pemeriksaan lapangan dalam format PDF atau Excel.
          </p>
        </div>

        <div className="flex flex-wrap gap-space-sm">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-error text-on-error font-label-md hover:opacity-90 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
            <span>{exporting === "pdf" ? "Mengekspor..." : "Ekspor PDF"}</span>
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport("excel")}
            className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-emerald-700 text-white font-label-md hover:opacity-90 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">table_view</span>
            <span>{exporting === "excel" ? "Mengekspor..." : "Ekspor Excel (.xlsx)"}</span>
          </button>
        </div>
      </div>

      <div className="mb-space-md">
        <EthicalAIBanner compact />
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm grid grid-cols-1 md:grid-cols-3 gap-space-sm mb-space-md">
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
        >
          <option value="Semua">Semua Periode</option>
          <option value="7 Hari Terakhir">7 Hari Terakhir</option>
          <option value="30 Hari Terakhir">30 Hari Terakhir</option>
        </select>

        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
        >
          <option value="Semua">Semua Kategori Prioritas</option>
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

      {error && <ErrorBanner message={error} onRetry={loadReport} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Tidak ada data sesuai filter laporan"
          description="Ubah filter periode, prioritas, atau status verifikasi."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md">
          <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
                  <tr>
                    <th className="p-space-md">Kode</th>
                    <th className="p-space-md">Nama</th>
                    <th className="p-space-md">Penghasilan</th>
                    <th className="p-space-md">Skor AI</th>
                    <th className="p-space-md">Prioritas</th>
                    <th className="p-space-md">Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30 font-body-sm">
                  {items.map((b) => (
                    <tr key={b.id}>
                      <td className="p-space-md font-label-md text-primary">
                        {b.household_code}
                      </td>
                      <td className="p-space-md">{b.head_name}</td>
                      <td className="p-space-md">{formatRupiah(b.monthly_income)}</td>
                      <td className="p-space-md font-semibold">
                        {b.latest_analysis ? b.latest_analysis.priority_score.toFixed(1) : "-"}
                      </td>
                      <td className="p-space-md">
                        <PriorityBadge category={b.latest_analysis?.priority_category} />
                      </td>
                      <td className="p-space-md">
                        <VerificationBadge status={b.latest_verification?.verification_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm h-fit">
            <h2 className="font-headline-sm text-on-surface mb-2">
              Ringkasan Status Verifikasi
            </h2>
            <div className="h-52 w-full">
              {donutData.length > 0 && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {donutData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="flex flex-col gap-1.5 font-body-sm mt-2">
              <div className="flex justify-between">
                <span>Belum Diverifikasi</span>
                <strong>{vCounts.Belum}</strong>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Sedang Diverifikasi</span>
                <strong>{vCounts.Sedang}</strong>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Selesai Diverifikasi</span>
                <strong>{vCounts.Selesai}</strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
