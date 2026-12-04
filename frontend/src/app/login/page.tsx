"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace(
        user.role === "Admin" ? "/admin/dashboard" : "/petugas/dashboard"
      );
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password.trim()) {
      setError("Email dan password wajib diisi.");
      return;
    }
    setSubmitting(true);
    try {
      const loggedUser = await login(email.trim(), password);
      router.replace(
        loggedUser.role === "Admin" ? "/admin/dashboard" : "/petugas/dashboard"
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Terjadi kesalahan saat menghubungi server.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError("");
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row">
      <div className="lg:w-1/2 bg-primary text-on-primary p-space-xl lg:p-16 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary-container flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-[26px]">
                shield_with_heart
              </span>
            </div>
            <div>
              <h1 className="font-headline-md text-headline-md font-bold">
                BansosSmart AI
              </h1>
              <p className="font-label-sm text-on-primary-container uppercase tracking-wider">
                KEMENSOS / PEMDA RI — PROTOTIPE SPK
              </p>
            </div>
          </div>

          <h2 className="font-display-lg text-display-lg mt-12 leading-tight">
            Rekomendasi Prioritas Verifikasi Bantuan Sosial Berbasis Explainable AI
          </h2>
          <p className="font-body-lg text-primary-fixed mt-4 max-w-xl leading-relaxed">
            Membantu Admin dan Petugas Desa/Kelurahan menyusun urutan prioritas
            verifikasi lapangan secara transparan, terstruktur, dan akuntabel.
          </p>
        </div>

        <div className="mt-10 p-space-md rounded-xl bg-primary-container/60 border border-white/15">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-secondary-container">
              verified_user
            </span>
            <p className="font-body-sm text-primary-fixed leading-relaxed">
              <strong>Prinsip Utama:</strong> AI hanya memberikan rekomendasi
              urutan prioritas verifikasi. Keputusan kelayakan penerima bantuan
              sepenuhnya ditetapkan oleh petugas setelah verifikasi faktual.
            </p>
          </div>
        </div>
      </div>

      <div className="lg:w-1/2 flex items-center justify-center p-space-xl">
        <div className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-space-xl shadow-sm border border-outline-variant/30">
          <h2 className="font-headline-lg text-headline-lg text-on-surface">
            Masuk ke Portal
          </h2>
          <p className="font-body-md text-on-surface-variant mt-1">
            Gunakan akun Admin atau Petugas yang terdaftar di sistem.
          </p>

          {error && (
            <div className="mt-space-md p-space-md rounded-xl bg-error-container text-on-error-container flex items-center gap-2 font-body-sm">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-space-lg flex flex-col gap-space-md">
            <div>
              <label className="block font-label-md text-on-surface mb-1">
                Email Pengguna
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@bansos.go.id"
                className="w-full h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant focus:outline-none focus:ring-2 focus:ring-primary/30 font-body-md"
              />
            </div>

            <div>
              <label className="block font-label-md text-on-surface mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant focus:outline-none focus:ring-2 focus:ring-primary/30 font-body-md"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[20px]">login</span>
              <span>{submitting ? "Memproses..." : "Masuk Sistem"}</span>
            </button>
          </form>

          <div className="mt-space-lg pt-space-md border-t border-outline-variant/40">
            <p className="font-label-sm text-on-surface-variant uppercase tracking-wider mb-2">
              Akun Demo Pengujian MVP
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("andi@bansos.go.id", "admin123")}
                className="p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-left transition-colors"
              >
                <div className="font-label-md text-primary">Admin (Andi)</div>
                <div className="font-body-sm text-on-surface-variant">
                  andi@bansos.go.id
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("siti@bansos.go.id", "petugas123")}
                className="p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-left transition-colors"
              >
                <div className="font-label-md text-secondary">Petugas (Siti)</div>
                <div className="font-body-sm text-on-surface-variant">
                  siti@bansos.go.id
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
