"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import {
  AIScoreGauge,
  ErrorBanner,
  PriorityBadge,
  VerificationBadge,
} from "@/components/SharedUI";
import { apiFetch, formatDateTime, formatRupiah } from "@/lib/api";
import type { Beneficiary, Verification } from "@/lib/types";

export default function PetugasPenerimaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Beneficiary | null>(null);
  const [history, setHistory] = useState<Verification[]>([]);
  const [tab, setTab] = useState<"profil" | "xai" | "riwayat">("profil");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([
      apiFetch<Beneficiary>(`/beneficiaries/${id}`),
      apiFetch<Verification[]>(`/verifications/${id}`),
    ])
      .then(([b, v]) => {
        setData(b);
        setHistory(v);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat detail."));
  }, [id]);

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Detail Calon Penerima">
      <div className="flex items-center justify-between mb-space-md">
        <div>
          <span className="font-label-sm text-primary">
            {data?.household_code || "..."}
          </span>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            {data?.head_name || "Memuat..."}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/petugas/penerima"
            className="px-4 h-10 rounded-lg bg-surface-container flex items-center font-label-md"
          >
            Kembali
          </Link>
          {data && (
            <Link
              href={`/petugas/penerima/form?id=${data.id}`}
              className="px-4 h-10 rounded-lg bg-primary-container text-on-primary flex items-center font-label-md"
            >
              Ubah Data
            </Link>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {data && (
        <>
          <div className="flex gap-2 mb-space-md">
            {(
              [
                ["profil", "Identitas & Ekonomi"],
                ["xai", "Skor AI & SHAP"],
                ["riwayat", "Riwayat Verifikasi"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-4 py-2 rounded-lg font-label-md ${
                  tab === key
                    ? "bg-primary-container text-on-primary"
                    : "bg-surface-container-lowest text-on-surface-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "profil" && (
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm grid grid-cols-1 md:grid-cols-2 gap-space-md font-body-md">
              <div>
                <div className="text-outline text-xs">Alamat</div>
                <div className="font-medium">
                  {data.address} (RT {data.rt} / RW {data.rw})
                </div>
              </div>
              <div>
                <div className="text-outline text-xs">Penghasilan Bulanan</div>
                <div className="font-medium">{formatRupiah(data.monthly_income)}</div>
              </div>
              <div>
                <div className="text-outline text-xs">Anggota / Tanggungan</div>
                <div className="font-medium">
                  {data.family_size} anggota / {data.dependents} tanggungan
                </div>
              </div>
              <div>
                <div className="text-outline text-xs">Pekerjaan</div>
                <div className="font-medium">{data.employment_status}</div>
              </div>
              <div>
                <div className="text-outline text-xs">Kondisi &amp; Kepemilikan Rumah</div>
                <div className="font-medium">
                  {data.house_condition} — {data.house_ownership}
                </div>
              </div>
              <div>
                <div className="text-outline text-xs">Catatan</div>
                <div className="font-medium">{data.notes || "-"}</div>
              </div>
            </div>
          )}

          {tab === "xai" && (
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              {data.latest_analysis ? (
                <div className="flex flex-col gap-space-md">
                  <div className="flex items-center gap-space-md">
                    <AIScoreGauge
                      score={data.latest_analysis.priority_score}
                      category={data.latest_analysis.priority_category}
                      size={96}
                    />
                    <div>
                      <PriorityBadge
                        category={data.latest_analysis.priority_category}
                      />
                      <div className="font-body-sm text-outline mt-1">
                        Versi Model: {data.latest_analysis.model_version}
                      </div>
                      <Link
                        href={`/petugas/analisis/${data.id}/penjelasan`}
                        className="inline-block mt-2 text-primary font-label-md hover:underline"
                      >
                        Buka Visualisasi Grafik SHAP Lengkap →
                      </Link>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {data.latest_analysis.explanations.map((e) => (
                      <div
                        key={e.id}
                        className="p-3 rounded-lg bg-surface-container-low flex justify-between gap-3 font-body-sm"
                      >
                        <span>{e.explanation_text}</span>
                        <span
                          className={`font-label-sm shrink-0 ${
                            e.contribution_value >= 0
                              ? "text-error"
                              : "text-emerald-700"
                          }`}
                        >
                          {e.contribution_value >= 0 ? "+" : ""}
                          {e.contribution_value.toFixed(3)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="font-body-md text-outline">
                  Belum ada hasil analisis AI untuk data ini.
                </p>
              )}
            </div>
          )}

          {tab === "riwayat" && (
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-3">
              {history.map((v) => (
                <div
                  key={v.id}
                  className="p-space-md rounded-lg bg-surface-container-low flex flex-col gap-1 font-body-sm"
                >
                  <div className="flex items-center justify-between">
                    <VerificationBadge status={v.verification_status} />
                    <span className="text-outline text-xs">
                      {formatDateTime(v.verified_at)} • {v.officer_name}
                    </span>
                  </div>
                  {v.verification_notes && <div>Catatan: {v.verification_notes}</div>}
                  {v.decision_reason && (
                    <div className="text-primary">
                      Alasan Perbedaan: {v.decision_reason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}

