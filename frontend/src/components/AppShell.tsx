"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { DashboardSummary, RoleName } from "@/lib/types";

interface NavItem {
  label: string;
  href: string;
  icon: string;
}

const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: "grid_view" },
  { label: "Data Calon Penerima", href: "/admin/penerima", icon: "group" },
  { label: "Hasil Analisis AI", href: "/admin/analisis", icon: "auto_awesome" },
  { label: "Laporan", href: "/admin/laporan", icon: "description" },
  { label: "Kelola Akun Petugas", href: "/admin/petugas", icon: "admin_panel_settings" },
  { label: "Log Aktivitas", href: "/admin/log-aktivitas", icon: "history" },
];

const PETUGAS_NAV: NavItem[] = [
  { label: "Dashboard", href: "/petugas/dashboard", icon: "grid_view" },
  { label: "Data Calon Penerima", href: "/petugas/penerima", icon: "groups" },
  { label: "Analisis AI", href: "/petugas/analisis", icon: "psychology" },
  { label: "Verifikasi Lapangan", href: "/petugas/verifikasi", icon: "how_to_reg" },
  { label: "Asisten Chatbot", href: "/petugas/chatbot", icon: "smart_toy" },
  { label: "Laporan", href: "/petugas/laporan", icon: "description" },
];

export function AppShell({
  children,
  allowedRole,
  breadcrumb,
}: {
  children: React.ReactNode;
  allowedRole: RoleName;
  breadcrumb: string;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [alertCount, setAlertCount] = useState(0);
  const [modelVersion, setModelVersion] = useState("v1.0.2");

  useEffect(() => {
    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== allowedRole) {
      router.replace(
        user.role === "Admin" ? "/admin/dashboard" : "/petugas/dashboard"
      );
    }
  }, [user, loading, allowedRole, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<DashboardSummary>("/dashboard/summary")
      .then((s) => {
        setAlertCount((s.needs_reanalysis_count || 0) + (s.incomplete_count || 0));
        if (s.latest_analysis?.model_version) {
          setModelVersion(s.latest_analysis.model_version);
        }
      })
      .catch(() => {});
  }, [user, pathname]);

  if (loading || !user || user.role !== allowedRole) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary flex items-center justify-center animate-pulse">
            <span className="material-symbols-outlined">shield_with_heart</span>
          </div>
          <p className="font-body-sm text-on-surface-variant">
            Memverifikasi sesi pengguna...
          </p>
        </div>
      </div>
    );
  }

  const isAdmin = allowedRole === "Admin";
  const navItems = isAdmin ? ADMIN_NAV : PETUGAS_NAV;
  const sidebarWidth = isAdmin ? "w-72" : "w-64";
  const contentOffset = isAdmin ? "lg:pl-72" : "lg:pl-64";
  const headerLeft = isAdmin ? "lg:left-72" : "lg:left-64";

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    const target = isAdmin ? "/admin/penerima" : "/petugas/penerima";
    router.push(q ? `${target}?search=${encodeURIComponent(q)}` : target);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-on-surface/30 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed left-0 top-0 h-full ${sidebarWidth} bg-surface-container-low z-50 flex flex-col justify-between shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex flex-col overflow-y-auto">
          <div className="p-space-lg flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm">
              <div className="w-9 h-9 rounded-xl bg-primary-container text-on-primary flex items-center justify-center shadow-sm">
                <span className="material-symbols-outlined text-[22px]">
                  shield_with_heart
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline-sm text-headline-sm text-primary tracking-tight font-bold">
                  BansosSmart AI
                </span>
                <span className="font-label-sm text-label-sm text-secondary tracking-wider uppercase font-semibold">
                  Sistem Tata Kelola
                </span>
              </div>
            </div>
            <div className="mt-space-xs">
              <span className="inline-flex items-center px-space-sm py-0.5 rounded-full bg-surface-container-high text-primary font-label-sm text-label-sm">
                KEMENSOS / PEMDA RI
              </span>
            </div>
          </div>

          <nav className="flex flex-col px-space-md gap-1 mt-space-sm">
            {navItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-space-md px-space-md py-space-sm rounded-lg transition-all font-label-lg text-label-lg ${
                    active
                      ? "bg-primary-container text-on-primary font-semibold shadow-sm"
                      : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-space-md flex flex-col gap-space-sm">
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-[0_1px_4px_rgba(0,0,0,0.03)] flex flex-col gap-space-xs">
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Model AI
              </span>
              <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary-container animate-pulse" />
                Active {modelVersion}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Mode Prototipe
              </span>
              <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-primary font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                Simulasi SPK
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-space-xs py-space-sm px-space-sm rounded-lg bg-surface-container hover:bg-error-container text-on-surface-variant hover:text-on-error-container transition-colors font-label-sm text-label-sm"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span>Keluar dari Sistem</span>
          </button>
        </div>
      </aside>

      <div className={contentOffset}>
        <header
          className={`no-print fixed top-0 left-0 ${headerLeft} right-0 h-16 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-between px-space-md lg:px-space-xl gap-space-md`}
        >
          <div className="flex items-center gap-space-md flex-1 max-w-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
              aria-label="Buka Menu"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>

            <div className="hidden md:flex items-center gap-space-xs font-label-md text-label-md text-on-surface-variant whitespace-nowrap">
              <span>{isAdmin ? "Portal Admin" : "Portal Petugas"}</span>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="text-primary font-semibold">{breadcrumb}</span>
            </div>

            <form onSubmit={handleGlobalSearch} className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
                search
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari kode keluarga (KRT-001) atau nama kepala keluarga..."
                className="w-full h-10 pl-9 pr-space-md bg-surface-container-lowest rounded-lg font-body-sm text-body-sm text-on-surface placeholder:text-outline border border-outline-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </form>
          </div>

          <div className="flex items-center gap-space-sm lg:gap-space-md">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-space-sm py-1 rounded-full bg-surface-container text-primary font-label-sm text-label-sm">
              <span className="w-2 h-2 rounded-full bg-secondary-container" />
              <span className="font-medium">
                {isOffline ? "Offline" : "Live Sync On"}
              </span>
            </div>

            <Link
              href={isAdmin ? "/admin/analisis" : "/petugas/analisis"}
              className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
              title={
                alertCount > 0
                  ? `${alertCount} data memerlukan perhatian/analisis ulang`
                  : "Notifikasi sistem"
              }
            >
              <span className="material-symbols-outlined text-[20px]">
                notifications
              </span>
              {alertCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error ring-2 ring-surface" />
              )}
            </Link>

            <div className="flex items-center gap-space-sm pl-space-xs">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label-md text-label-md">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="font-label-md text-label-md text-on-surface font-semibold leading-tight">
                  {user.name}
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant leading-tight">
                  {user.role} Sistem
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="relative pt-16 bg-surface min-h-screen w-full px-space-md lg:px-space-xl">
          {isOffline && (
            <div className="no-print mt-space-md p-space-md rounded-xl bg-error-container text-on-error-container flex items-center gap-space-sm shadow-sm">
              <span className="material-symbols-outlined text-[20px]">
                wifi_off
              </span>
              <span className="font-body-sm text-body-sm font-medium">
                Koneksi internet terputus. Perubahan data tidak dapat disimpan sampai koneksi pulih.
              </span>
            </div>
          )}
          <div className="flex flex-col w-full py-space-md pb-space-xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
