"use client";

import React from "react";

export function EthicalAIBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`rounded-xl border border-primary/20 bg-surface-container-low ${
        compact ? "p-space-md" : "p-space-lg"
      } flex items-start gap-space-md`}
    >
      <div className="w-10 h-10 rounded-lg bg-primary-fixed text-primary flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-[22px]">policy</span>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-headline-sm text-headline-sm text-primary">
            Prinsip Etika &amp; Kepatuhan AI (Human-in-the-Loop)
          </span>
          <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-label-sm">
            Mandatory Compliance
          </span>
        </div>
        <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
          Skor dan kategori yang ditampilkan oleh model Machine Learning (prototipe data sintetis)
          hanya berfungsi sebagai <strong>rekomendasi urutan prioritas verifikasi</strong>,{" "}
          <strong>bukan</strong> penetapan kelayakan atau keputusan final penerimaan bantuan sosial.
          Keputusan akhir tetap berada di tangan petugas dan pemerintah desa setelah verifikasi faktual.
        </p>
      </div>
    </div>
  );
}

export function PriorityBadge({
  category,
}: {
  category?: "Tinggi" | "Sedang" | "Rendah" | string | null;
}) {
  if (!category) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
        Belum Dianalisis
      </span>
    );
  }
  if (category === "Tinggi") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-error" />
        Tinggi
      </span>
    );
  }
  if (category === "Sedang") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-label-sm text-label-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
        Sedang
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-label-sm text-label-sm">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
      Rendah
    </span>
  );
}

export function VerificationBadge({ status }: { status?: string | null }) {
  const s = status || "Belum Diverifikasi";
  if (s === "Selesai Diverifikasi") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-label-sm text-label-sm">
        <span className="material-symbols-outlined text-[14px]">check_circle</span>
        Selesai Diverifikasi
      </span>
    );
  }
  if (s === "Sedang Diverifikasi") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm">
        <span className="material-symbols-outlined text-[14px]">pending</span>
        Sedang Diverifikasi
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
      <span className="material-symbols-outlined text-[14px]">schedule</span>
      Belum Diverifikasi
    </span>
  );
}

export function AIScoreGauge({
  score,
  category,
  size = 84,
}: {
  score: number;
  category: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    category === "Tinggi"
      ? "#ba1a1a"
      : category === "Sedang"
      ? "#d97706"
      : "#059669";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#e5eeff"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-headline-sm text-on-surface font-bold leading-none">
          {clamped.toFixed(0)}
        </span>
        <span className="font-label-sm text-[10px] text-outline mt-0.5">
          / 100
        </span>
      </div>
    </div>
  );
}

export function EmptyState({
  icon = "folder_open",
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-space-xl shadow-sm flex flex-col items-center justify-center text-center border border-outline-variant/30">
      <div className="w-16 h-16 rounded-2xl bg-surface-container-low flex items-center justify-center text-secondary mb-space-md">
        <span className="material-symbols-outlined text-[32px]">{icon}</span>
      </div>
      <h3 className="font-headline-md text-headline-md text-on-surface">
        {title}
      </h3>
      <p className="font-body-md text-body-md text-on-surface-variant max-w-md mt-1">
        {description}
      </p>
      {action && <div className="mt-space-md">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl bg-error-container text-on-error-container p-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
      <div className="flex items-center gap-space-sm">
        <span className="material-symbols-outlined text-[22px]">error</span>
        <span className="font-body-sm text-body-sm font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-lg bg-error text-on-error font-label-sm text-label-sm hover:opacity-90 transition-opacity self-start sm:self-center"
        >
          Coba Kembali
        </button>
      )}
    </div>
  );
}

