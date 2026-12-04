const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("bansos_token");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server API. Periksa koneksi jaringan atau status server backend.",
      0
    );
  }

  if (!res.ok) {
    let errBody: Record<string, unknown> = {};
    try {
      errBody = await res.json();
    } catch {
      errBody = {};
    }
    const detail = errBody.detail;
    const message =
      typeof detail === "string"
        ? detail
        : typeof detail === "object" && detail && "message" in detail
        ? String((detail as { message: unknown }).message)
        : `Permintaan gagal (HTTP ${res.status})`;
    throw new ApiError(message, res.status, detail);
  }

  return (await res.json()) as T;
}

export async function downloadReportFile(
  format: "pdf" | "excel",
  params: { priority?: string; verification_status?: string; period?: string }
): Promise<void> {
  const token = getStoredToken();
  const qs = new URLSearchParams();
  if (params.priority && params.priority !== "Semua")
    qs.set("priority", params.priority);
  if (params.verification_status && params.verification_status !== "Semua")
    qs.set("verification_status", params.verification_status);
  if (params.period && params.period !== "Semua")
    qs.set("period", params.period);

  const res = await fetch(`${API_BASE}/reports/export/${format}?${qs.toString()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(`Gagal mengekspor laporan ${format.toUpperCase()}.`, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download =
    format === "pdf"
      ? "Laporan_BansosSmart_AI.pdf"
      : "Laporan_BansosSmart_AI.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatRupiah(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

