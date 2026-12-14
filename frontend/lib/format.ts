import type { TicketStatus } from "./types";

export function toDateInputValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(value?: string | null, options?: Intl.DateTimeFormatOptions): string {
  if (!value) return "-";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", options ?? { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function formatTime(value?: string | null): string {
  if (!value) return "-";
  const timeOnly = /^\d{2}:\d{2}(:\d{2})?$/.test(value);
  const date = new Date(timeOnly ? `1970-01-01T${value}` : value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatClock(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

export function minutesLabel(value?: number | null): string {
  if (value == null) return "-";
  if (value <= 1) return "kurang dari 1 menit";
  return `± ${value} menit`;
}

const ticketStatus: Record<TicketStatus, { label: string; tone: "neutral" | "info" | "warning" | "success" | "danger" }> = {
  waiting: { label: "Menunggu", tone: "neutral" },
  called: { label: "Dipanggil", tone: "warning" },
  serving: { label: "Dilayani", tone: "info" },
  completed: { label: "Selesai", tone: "success" },
  skipped: { label: "Dilewati", tone: "warning" },
  cancelled: { label: "Dibatalkan", tone: "danger" },
};

export function ticketStatusMeta(status: TicketStatus) {
  return ticketStatus[status] ?? { label: status, tone: "neutral" as const };
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Silakan coba kembali.";
}

export function formatAccountSubtitle(email?: string | null): string {
  const clean = (email ?? "").trim();
  if (!clean) return "";
  if (/^mcs-[0-9a-f-]{36}@monitor-cs\.local$/i.test(clean)) return "Akun Monitoring CS";
  if (clean.toLowerCase().endsWith("@monitor-cs.local")) {
    return `@${clean.slice(0, -"@monitor-cs.local".length)}`;
  }
  return clean;
}

export function formatBranchDisplayName(name?: string | null): string {
  const clean = (name ?? "").trim();
  if (!clean) return "Raja Emas Indonesia";
  if (/^raja emas indonesia\b/i.test(clean)) return clean;
  return `Raja Emas Indonesia - ${clean}`;
}

export function formatBranchShortName(name?: string | null): string {
  const clean = (name ?? "").trim();
  if (!clean) return "Raja Emas Indonesia";
  const withoutBrand = clean.replace(/^raja\s+emas(?:\s+indonesia)?\s*[-\u2013\u2014]\s*/i, "").trim();
  const segments = withoutBrand
    .split(/\s*[-\u2013\u2014]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  return segments.at(-1) ?? (withoutBrand || clean);
}

const GOLD_PRODUCT_NAME_OVERRIDES: Record<string, string> = {
  "LM ANTAM BARU": "LM Antam Baru",
  "LM ANTAM LAMA": "LM Antam Lama",
  "LM NON SERTIF": "LM Non Sertif",
  PALADIUM: "Paladium",
  PLATINUM: "Platinum",
  PERAK: "Perak",
};

export function formatGoldProductName(value: string): string {
  const clean = value.replace(/\s*\([^)]*\)/g, "").trim();
  return GOLD_PRODUCT_NAME_OVERRIDES[clean.toUpperCase()] ?? clean;
}

export function elapsedMinutes(value?: string | null): number {
  if (!value) return 0;
  const difference = Date.now() - new Date(value).getTime();
  return Number.isNaN(difference) ? 0 : Math.max(0, Math.floor(difference / 60000));
}
