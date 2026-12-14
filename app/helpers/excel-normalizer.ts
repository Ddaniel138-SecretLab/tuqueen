export function normalizeHeaderKey(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function cleanCellString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "-" || trimmed === "--") return null;
  return trimmed;
}

export function cleanBankAccount(value: unknown): string {
  const raw = cleanCellString(value);
  if (!raw) return "";
  // Strip internal spaces or accidental decimal suffixes while keeping leading zeros
  return raw.replace(/\s+/g, "").replace(/\.0+$/, "");
}

export function parseCurrencyNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  const raw = cleanCellString(value);
  if (!raw) return NaN;
  const digitsOnly = raw.replace(/[^\d.-]/g, "");
  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) ? Math.round(parsed) : NaN;
}

export function parseWorkdaysNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  const raw = cleanCellString(value);
  if (!raw) return NaN;
  const normalized = raw.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function parseFlexibleDateToIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;

  // Handle Excel numeric serial date
  if (typeof value === "number" && value > 20000 && value < 90000) {
    const utcDays = Math.floor(value - 25569);
    const date = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString().slice(0, 10);
    }
  }

  const raw = cleanCellString(value);
  if (!raw) return null;

  // ISO format YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  // Vietnamese format DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const check = new Date(year, month - 1, day);
    if (
      check.getFullYear() === year &&
      check.getMonth() === month - 1 &&
      check.getDate() === day
    ) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  return null;
}