"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner } from "@/components/SharedUI";
import { apiFetch, formatDateTime } from "@/lib/api";
import type { User } from "@/lib/types";

export default function AdminPetugasPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<"all" | "active" | "inactive">("all");
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRole, setFormRole] = useState<"Petugas" | "Admin">("Petugas");
  const [formError, setFormError] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const loadUsers = async () => {
    setError("");
    try {
      const qs = new URLSearchParams();
      if (tab !== "all") qs.set("status_filter", tab);
      if (search.trim()) qs.set("search", search.trim());
      const data = await apiFetch<User[]>(`/users?${qs.toString()}`);
      setUsers(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat daftar akun.");
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const openCreate = () => {
    setEditingUser(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormRole("Petugas");
    setFormError("");
    setDrawerOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPassword("");
    setFormRole(u.role);
    setFormError("");
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (formName.trim().length < 2) {
      setFormError("Nama minimal 2 karakter.");
      return;
    }
    if (!formEmail.includes("@")) {
      setFormError("Format email tidak valid.");
      return;
    }
    if (!editingUser && formPassword.length < 6) {
      setFormError("Password minimal 6 karakter.");
      return;
    }

    try {
      if (editingUser) {
        const body: Record<string, unknown> = {
          name: formName.trim(),
          email: formEmail.trim(),
        };
        if (formPassword.trim()) body.password = formPassword.trim();
        await apiFetch(`/users/${editingUser.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        showToast("Akun berhasil diperbarui.");
      } else {
        await apiFetch("/users", {
          method: "POST",
          body: JSON.stringify({
            name: formName.trim(),
            email: formEmail.trim(),
            password: formPassword,
            role_name: formRole,
            is_active: true,
          }),
        });
        showToast("Akun petugas baru berhasil ditambahkan.");
      }
      setDrawerOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan akun.");
    }
  };

  const toggleStatus = async (u: User) => {
    try {
      await apiFetch(`/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      showToast(
        `Akun ${u.name} ${!u.is_active ? "diaktifkan" : "dinonaktifkan"}.`
      );
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status akun.");
    }
  };

  const totalCount = users.length;
  const activeCount = users.filter((u) => u.is_active).length;
  const inactiveCount = users.filter((u) => !u.is_active).length;
  const topOfficers = [...users]
    .filter((u) => u.role === "Petugas")
    .sort((a, b) => (b.verification_count || 0) - (a.verification_count || 0))
    .slice(0, 3);

  return (
    <AppShell allowedRole="Admin" breadcrumb="Kelola Akun Petugas">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-md">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Kelola Akun Petugas &amp; Hak Akses
          </h1>
          <p className="font-body-sm text-on-surface-variant">
            Kontrol akses petugas pendataan dan verifikator lapangan sesuai kebijakan keamanan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-md shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          <span>Tambah Akun Petugas</span>
        </button>
      </div>

      <div className="mb-space-md p-space-md rounded-xl bg-surface-container-low border border-primary/15 flex items-center gap-3">
        <span className="material-symbols-outlined text-primary">shield_lock</span>
        <span className="font-body-sm text-on-surface-variant">
          <strong>Kebijakan Keamanan RBAC:</strong> Petugas tidak memiliki akses untuk mengelola akun atau melihat halaman ini. Seluruh perubahan status akun dicatat otomatis ke Log Aktivitas.
        </span>
      </div>

      {toast && (
        <div className="mb-space-md p-space-md rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 font-body-sm">
          {toast}
        </div>
      )}
      {error && <ErrorBanner message={error} onRetry={loadUsers} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md mb-space-md">
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-space-sm">
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <span className="font-label-sm text-outline">Total Akun</span>
            <div className="font-display-lg text-on-surface">{totalCount}</div>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <span className="font-label-sm text-emerald-700">Akun Aktif</span>
            <div className="font-display-lg text-emerald-700">{activeCount}</div>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <span className="font-label-sm text-error">Nonaktif</span>
            <div className="font-display-lg text-error">{inactiveCount}</div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <div className="font-label-md text-primary mb-2 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[18px]">leaderboard</span>
            Capaian Survei Petugas
          </div>
          <div className="flex flex-col gap-1.5 font-body-sm">
            {topOfficers.map((o) => (
              <div key={o.id} className="flex justify-between">
                <span className="truncate">{o.name}</span>
                <span className="font-label-sm text-secondary">
                  {o.verification_count || 0} verifikasi
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col sm:flex-row justify-between gap-space-sm mb-space-md">
        <div className="flex gap-2">
          {(["all", "active", "inactive"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg font-label-sm ${
                tab === t
                  ? "bg-primary-container text-on-primary"
                  : "bg-surface-container-low text-on-surface-variant"
              }`}
            >
              {t === "all" ? "Semua" : t === "active" ? "Aktif" : "Nonaktif"}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau email..."
            className="h-9 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
          />
          <button
            type="submit"
            className="px-3 h-9 rounded-lg bg-surface-container text-primary font-label-sm"
          >
            Cari
          </button>
        </form>
      </div>

      <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase">
              <tr>
                <th className="p-space-md">Nama</th>
                <th className="p-space-md">Email</th>
                <th className="p-space-md">Role</th>
                <th className="p-space-md">Status</th>
                <th className="p-space-md">Terdaftar</th>
                <th className="p-space-md text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 font-body-sm">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-space-md font-medium">{u.name}</td>
                  <td className="p-space-md text-on-surface-variant">{u.email}</td>
                  <td className="p-space-md">
                    <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-label-sm">
                      {u.role}
                    </span>
                  </td>
                  <td className="p-space-md">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label-sm ${
                        u.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-error-container text-on-error-container"
                      }`}
                    >
                      {u.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="p-space-md text-outline">
                    {formatDateTime(u.created_at)}
                  </td>
                  <td className="p-space-md text-right flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="px-2.5 py-1 rounded bg-surface-container hover:bg-surface-container-high text-primary font-label-sm"
                    >
                      Ubah / Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className={`px-2.5 py-1 rounded font-label-sm ${
                        u.is_active
                          ? "bg-error-container text-on-error-container"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex justify-end">
          <div className="bg-surface-container-lowest w-full max-w-md h-full p-space-lg shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-outline-variant/40">
                <h2 className="font-headline-md text-on-surface">
                  {editingUser ? "Ubah Akun Petugas" : "Tambah Akun Baru"}
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              {formError && (
                <div className="mt-3 p-3 rounded-lg bg-error-container text-on-error-container font-body-sm">
                  {formError}
                </div>
              )}

              <form id="user-form" onSubmit={handleSave} className="mt-4 flex flex-col gap-4">
                <div>
                  <label className="block font-label-md mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                    required
                  />
                </div>
                <div>
                  <label className="block font-label-md mb-1">Email</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                    required
                  />
                </div>
                {!editingUser && (
                  <div>
                    <label className="block font-label-md mb-1">Role</label>
                    <select
                      value={formRole}
                      onChange={(e) =>
                        setFormRole(e.target.value as "Petugas" | "Admin")
                      }
                      className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                    >
                      <option value="Petugas">Petugas</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                )}
                <div>
                  <label className="block font-label-md mb-1">
                    {editingUser ? "Reset Password (opsional)" : "Password"}
                  </label>
                  <input
                    type="password"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={
                      editingUser ? "Kosongkan jika tidak diubah" : "Minimal 6 karakter"
                    }
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant"
                  />
                </div>
              </form>
            </div>

            <div className="pt-4 border-t border-outline-variant/40 flex gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex-1 h-10 rounded-lg bg-surface-container text-on-surface font-label-md"
              >
                Batal
              </button>
              <button
                type="submit"
                form="user-form"
                className="flex-1 h-10 rounded-lg bg-primary-container text-on-primary font-label-md"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
