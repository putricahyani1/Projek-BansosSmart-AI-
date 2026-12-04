"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import {
  AIScoreGauge,
  EmptyState,
  ErrorBanner,
  EthicalAIBanner,
  PriorityBadge,
} from "@/components/SharedUI";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { Analysis, Beneficiary } from "@/lib/types";

export default function PenjelasanXAIPage() {
  const { id } = useParams<{ id: string }>();
  const [beneficiary, setBeneficiary] = useState<Beneficiary | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      apiFetch<Beneficiary>(`/beneficiaries/${id}`),
      apiFetch<Analysis>(`/analyses/${id}/explanation`).catch(() => null),
    ])
      .then(([b, a]) => {
        setBeneficiary(b);
        setAnalysis(a);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat data XAI."))
      .finally(() => setLoading(false));
  }, [id]);

  const chartData = (analysis?.explanations || []).map((e) => ({
    name: e.feature_name,
    value: Number(e.contribution_value.toFixed(4)),
    feature_value: e.feature_value,
  }));

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Penjelasan XAI (SHAP)">
      <div className="flex items-center justify-between mb-space-md">
        <div>
          <span className="font-label-sm text-primary">
            {beneficiary?.household_code || "..."}
          </span>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Penjelasan Hasil Analisis AI — {beneficiary?.head_name || ""}
          </h1>
        </div>
        <Link
          href="/petugas/analisis"
          className="px-4 h-10 rounded-lg bg-surface-container flex items-center font-label-md"
        >
          Kembali ke Peringkat
        </Link>
      </div>

      <div className="mb-space-md">
        <EthicalAIBanner compact />
      </div>

      {error && <ErrorBanner message={error} />}

      {!loading && !analysis ? (
        <EmptyState
          icon="analytics"
          title="Hasil analisis AI belum tersedia"
          description="Belum ada analisis yang dijalankan untuk calon penerima ini. Sistem tidak menampilkan skor atau penjelasan palsu."
          action={
            <Link
              href="/petugas/analisis"
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary font-label-md"
            >
              Ke Halaman Analisis AI
            </Link>
          }
        />
      ) : (
        analysis && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md">
            <div className="xl:col-span-7 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <h2 className="font-headline-sm text-on-surface mb-1">
                Kontribusi Fitur SHAP (TreeExplainer)
              </h2>
              <p className="font-body-sm text-on-surface-variant mb-4">
                Nilai merah (+) mendorong prioritas lebih tinggi; nilai hijau (-) menurunkan prioritas.
              </p>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 5, right: 24, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5eeff" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={150}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip />
                    <ReferenceLine x={0} stroke="#757684" />
                    <Bar dataKey="value" radius={[4, 4, 4, 4]}>
                      {chartData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={entry.value >= 0 ? "#ba1a1a" : "#059669"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-5 bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between pb-3 border-b border-outline-variant/30">
                <div>
                  <div className="font-label-sm text-outline">Rekomendasi Prioritas</div>
                  <div className="mt-1">
                    <PriorityBadge category={analysis.priority_category} />
                  </div>
                  <div className="font-body-sm text-outline mt-1">
                    Model {analysis.model_version} • {formatDateTime(analysis.created_at)}
                  </div>
                </div>
                <AIScoreGauge
                  score={analysis.priority_score}
                  category={analysis.priority_category}
                  size={88}
                />
              </div>

              <div>
                <h3 className="font-label-md text-on-surface mb-2">
                  Penjelasan Bahasa Sederhana
                </h3>
                <div className="flex flex-col gap-2">
                  {analysis.explanations.map((e) => (
                    <div
                      key={e.id}
                      className="p-2.5 rounded-lg bg-surface-container-low font-body-sm text-on-surface-variant"
                    >
                      {e.explanation_text}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </AppShell>
  );
}

