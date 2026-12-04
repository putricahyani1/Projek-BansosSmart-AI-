"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  AIScoreGauge,
  EmptyState,
  ErrorBanner,
  EthicalAIBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { Beneficiary } from "@/lib/types";

export default function AdminAnalisisPage() {
  const [ranking, setRanking] = useState<Beneficiary[]>([]);
  const [selected, setSelected] = useState<Beneficiary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadRanking = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Beneficiary[]>("/analyses/ranking");
      setRanking(data);
      if (data.length > 0 && !selected) {
        setSelected(data[0]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat hasil analisis AI.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRanking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AppShell allowedRole="Admin" breadcrumb="Hasil Analisis AI">
      <div className="mb-space-md">
        <h1 className="font-headline-lg text-headline-lg text-on-surface">
          Hasil Analisis &amp; Peringkat Prioritas AI
        </h1>
        <p className="font-body-sm text-on-surface-variant">
          Urutan rekomendasi prioritas verifikasi berdasarkan skor model Random Forest dan penjelasan SHAP.
        </p>
      </div>

      <div className="mb-space-md">
        <EthicalAIBanner />
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRanking} />}

      {!loading && ranking.length === 0 ? (
        <EmptyState
          icon="psychology"
          title="Belum ada hasil analisis AI"
          description="Petugas belum menjalankan analisis pada data calon penerima."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md">
          <div className="xl:col-span-7 bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
                  <tr>
                    <th className="p-space-md">Peringkat</th>
                    <th className="p-space-md">Calon Penerima</th>
                    <th className="p-space-md">Skor</th>
                    <th className="p-space-md">Kategori</th>
                    <th className="p-space-md">Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30 font-body-sm">
                  {ranking.map((b, idx) => {
                    const isActive = selected?.id === b.id;
                    return (
                      <tr
                        key={b.id}
                        onClick={() => setSelected(b)}
                        className={`cursor-pointer transition-colors ${
                          isActive
                            ? "bg-surface-container-high/60"
                            : "hover:bg-surface-container-low/50"
                        }`}
                      >
                        <td className="p-space-md font-label-md text-primary">
                          #{idx + 1}
                        </td>
                        <td className="p-space-md">
                          <div className="font-semibold text-on-surface">
                            {b.head_name}
                          </div>
                          <div className="text-body-sm text-outline">
                            {b.household_code} • RT {b.rt}/RW {b.rw}
                          </div>
                        </td>
                        <td className="p-space-md font-headline-sm text-on-surface">
                          {b.latest_analysis?.priority_score.toFixed(1)}
                        </td>
                        <td className="p-space-md">
                          <PriorityBadge
                            category={b.latest_analysis?.priority_category}
                          />
                        </td>
                        <td className="p-space-md">
                          <VerificationBadge
                            status={b.latest_verification?.verification_status}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-5 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm h-fit">
            {selected?.latest_analysis ? (
              <div className="flex flex-col gap-space-md">
                <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3">
                  <div>
                    <span className="font-label-sm text-primary">
                      {selected.household_code}
                    </span>
                    <h2 className="font-headline-md text-on-surface">
                      {selected.head_name}
                    </h2>
                    <span className="font-body-sm text-outline">
                      Model {selected.latest_analysis.model_version} •{" "}
                      {formatDateTime(selected.latest_analysis.created_at)}
                    </span>
                  </div>
                  <AIScoreGauge
                    score={selected.latest_analysis.priority_score}
                    category={selected.latest_analysis.priority_category}
                  />
                </div>

                <div>
                  <h3 className="font-label-md text-on-surface mb-2">
                    Ringkasan Kontribusi Faktor (Explainable AI — SHAP)
                  </h3>
                  <div className="flex flex-col gap-2">
                    {selected.latest_analysis.explanations.map((exp) => {
                      const pos = exp.contribution_value >= 0;
                      const barPct = Math.min(
                        100,
                        Math.abs(exp.contribution_value) * 300
                      );
                      return (
                        <div
                          key={exp.id}
                          className="p-2.5 rounded-lg bg-surface-container-low"
                        >
                          <div className="flex justify-between font-label-sm mb-1">
                            <span>
                              {exp.feature_name}: <strong>{exp.feature_value}</strong>
                            </span>
                            <span
                              className={pos ? "text-error" : "text-emerald-700"}
                            >
                              {pos ? "+" : ""}
                              {exp.contribution_value.toFixed(3)}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                pos ? "bg-error" : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.max(8, barPct)}%` }}
                            />
                          </div>
                          <p className="font-body-sm text-on-surface-variant mt-1">
                            {exp.explanation_text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="font-body-sm text-outline">
                Pilih salah satu baris pada tabel untuk melihat penjelasan SHAP.
              </p>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}

