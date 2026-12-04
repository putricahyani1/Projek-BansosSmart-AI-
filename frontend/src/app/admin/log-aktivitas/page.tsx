"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner } from "@/components/SharedUI";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { AuditLog } from "@/lib/types";

export default function AdminLogAktivitasPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [activityFilter, setActivityFilter] = useState("Semua");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [error, setError] = useState("");

  const loadLogs = async () => {
    setError("");
    try {
      const qs =
        activityFilter !== "Semua"
          ? `?activity=${encodeURIComponent(activityFilter)}`
          : "";
      const data = await apiFetch<AuditLog[]>(`/audit-logs${qs}`);
      setLogs(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat log aktivitas.");
    }
  };

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityFilter]);

  return (
    <AppShell allowedRole="Admin" breadcrumb="Log Aktivitas Audit">
      <div className="hidden print-only mb-6 border-b-2 border-primary pb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-primary">
              SERTIFIKAT RINGKASAN AUDIT SISTEM — BANSOSSMART AI
            </h1>
            <p className="text-sm text-gray-600">
              Sistem Tata Kelola SPK Prioritas Bantuan Sosial (Read-Only Immutable Trail)
            </p>
          </div>
          <span className="text-xs px-2 py-1 border border-primary text-primary font-semibold">
            DOKUMEN AUDIT A4
          </span>
        </div>
      </div>

      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Log Aktivitas &amp; Jejak Audit (Read-Only)
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Rekaman aktivitas sistem bersifat baca-saja untuk akuntabilitas dan kepatuhan audit.
          </p>
        </div>

        <div className="flex gap-2">
          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
            className="h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/60 font-body-sm"
          >
            <option value="Semua">Semua Aktivitas</option>
            <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
            <option value="BENEFICIARY_CREATED">BENEFICIARY_CREATED</option>
            <option value="BENEFICIARY_UPDATED">BENEFICIARY_UPDATED</option>
            <option value="ANALYSIS_RUN">ANALYSIS_RUN</option>
            <option value="VERIFICATION_RECORDED">VERIFICATION_RECORDED</option>
            <option value="REPORT_EXPORTED_PDF">REPORT_EXPORTED_PDF</option>
            <option value="REPORT_EXPORTED_EXCEL">REPORT_EXPORTED_EXCEL</option>
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary-container text-on-primary font-label-md"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Cetak Audit (A4)</span>
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadLogs} />}

      <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
              <tr>
                <th className="p-space-md">Waktu</th>
                <th className="p-space-md">Pengguna</th>
                <th className="p-space-md">Aktivitas</th>
                <th className="p-space-md">Deskripsi</th>
                <th className="no-print p-space-md text-right">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 font-body-sm">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-surface-container-low/40">
                  <td className="p-space-md whitespace-nowrap text-outline">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="p-space-md">
                    <div className="font-medium">{log.user_name}</div>
                    <div className="text-label-sm text-outline">{log.user_role}</div>
                  </td>
                  <td className="p-space-md">
                    <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-label-sm">
                      {log.activity}
                    </span>
                  </td>
                  <td className="p-space-md text-on-surface-variant">
                    {log.description}
                  </td>
                  <td className="no-print p-space-md text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-primary font-label-sm"
                    >
                      JSON
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-space-lg shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/40">
              <h2 className="font-headline-md text-on-surface">
                Metadata Inspector — {selectedLog.activity}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1.5 rounded-lg hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <pre className="mt-4 p-4 rounded-xl bg-on-surface text-surface text-xs overflow-x-auto">
              {JSON.stringify(selectedLog.metadata, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </AppShell>
  );
}
