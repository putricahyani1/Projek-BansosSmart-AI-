"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import {
  EmptyState,
  ErrorBanner,
  EthicalAIBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { Beneficiary } from "@/lib/types";

export default function PetugasAnalisisPage() {
  const [allBens, setAllBens] = useState<Beneficiary[]>([]);
  const [ranking, setRanking] = useState<Beneficiary[]>([]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    setError("");
    try {
      const [all, rank] = await Promise.all([
        apiFetch<Beneficiary[]>("/beneficiaries"),
        apiFetch<Beneficiary[]>("/analyses/ranking"),
      ]);
      setAllBens(all);
      setRanking(rank);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data analisis.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunAnalysis = async () => {
    setRunning(true);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{
        analyzed_count: number;
        skipped_incomplete: string[];
        message: string;
      }>("/analyses/run", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setMessage(res.message);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analisis AI gagal dijalankan.");
    } finally {
      setRunning(false);
    }
  };

  const readyCount = allBens.filter((b) => b.is_complete).length;
  const incompleteCount = allBens.filter((b) => !b.is_complete).length;
  const reanalysisCount = allBens.filter((b) => b.needs_reanalysis).length;

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Analisis AI">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Analisis Prioritas Machine Learning
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Jalankan model Random Forest untuk memperoleh urutan prioritas verifikasi dan penjelasan SHAP.
          </p>
        </div>
        <button
          type="button"
          disabled={running || readyCount === 0}
          onClick={handleRunAnalysis}
          className="inline-flex items-center gap-2 px-5 h-11 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-lg shadow-sm disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
          <span>{running ? "Memproses Model..." : "Jalankan Analisis AI"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md mb-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-emerald-700">Data Siap Dianalisis</span>
          <div className="font-headline-lg text-emerald-700 mt-1">{readyCount}</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-amber-700">Perlu Analisis Ulang</span>
          <div className="font-headline-lg text-amber-700 mt-1">{reanalysisCount}</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <span className="font-label-sm text-error">Data Belum Lengkap</span>
          <div className="font-headline-lg text-error mt-1">{incompleteCount}</div>
        </div>
      </div>

      <div className="mb-space-md">
        <EthicalAIBanner compact />
      </div>

      {message && (
        <div className="mb-space-md p-space-md rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-body-sm">
          {message}
        </div>
      )}
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {ranking.length === 0 ? (
        <EmptyState
          icon="psychology"
          title="Belum ada hasil analisis AI"
          description="Klik tombol 'Jalankan Analisis AI' di atas untuk memproses data calon penerima yang lengkap."
        />
      ) : (
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
                <tr>
                  <th className="p-space-md">Peringkat</th>
                  <th className="p-space-md">Calon Penerima</th>
                  <th className="p-space-md">Skor AI</th>
                  <th className="p-space-md">Prioritas</th>
                  <th className="p-space-md">Waktu &amp; Versi</th>
                  <th className="p-space-md">Verifikasi</th>
                  <th className="p-space-md text-right">Penjelasan XAI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 font-body-sm">
                {ranking.map((b, idx) => (
                  <tr key={b.id} className="hover:bg-surface-container-low/40">
                    <td className="p-space-md font-label-md text-primary">#{idx + 1}</td>
                    <td className="p-space-md">
                      <div className="font-medium">{b.head_name}</div>
                      <div className="text-xs text-outline">
                        {b.household_code}
                        {b.needs_reanalysis && " • Perlu Analisis Ulang"}
                      </div>
                    </td>
                    <td className="p-space-md font-headline-sm">
                      {b.latest_analysis?.priority_score.toFixed(1)}
                    </td>
                    <td className="p-space-md">
                      <PriorityBadge category={b.latest_analysis?.priority_category} />
                    </td>
                    <td className="p-space-md text-xs text-outline">
                      {b.latest_analysis?.model_version} •{" "}
                      {formatDateTime(b.latest_analysis?.created_at)}
                    </td>
                    <td className="p-space-md">
                      <VerificationBadge status={b.latest_verification?.verification_status} />
                    </td>
                    <td className="p-space-md text-right">
                      <Link
                        href={`/petugas/analisis/${b.id}/penjelasan`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-label-sm"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          bar_chart
                        </span>
                        Lihat SHAP
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
