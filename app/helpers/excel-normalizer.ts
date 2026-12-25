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
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.round(value) : NaN;
  }
  const raw = cleanCellString(value);
  if (!raw) return NaN;

  // Strip currency text & whitespace while keeping digits, signs, dots, commas
  let cleaned = raw.replace(/[^\d.,-]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === ",") {
    return NaN;
  }

  const hasDot = cleaned.includes(".");
  const hasComma = cleaned.includes(",");

  if (hasDot && hasComma) {
    // Whichever separator appears last is the decimal separator (e.g. 10.000.000,5 vs 10,000,000.5)
    const lastDot = cleaned.lastIndexOf(".");
    const lastComma = cleaned.lastIndexOf(",");
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (hasDot) {
    // Treat dots as thousands separators if formatted as 1.000 / 10.000.000 or multiple dots
    const dotCount = (cleaned.match(/\./g) || []).length;
    if (dotCount > 1 || /^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/\./g, "");
    }
  } else if (hasComma) {
    // Treat commas as thousands separators if formatted as 1,000 / 10,000,000 or multiple commas
    const commaCount = (cleaned.match(/,/g) || []).length;
    if (commaCount > 1 || /^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, "");
    } else {
      cleaned = cleaned.replace(",", ".");
    }
  }

  const parsed = Number(cleaned);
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

  // ISO format YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = raw.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const check = new Date(year, month - 1, day);
    if (
      check.getFullYear() === year &&
      check.getMonth() === month - 1 &&
      check.getDate() === day
    ) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return null;
  }

  // Vietnamese format DD/MM/YYYY, DD-MM-YYYY, or DD/MM/YY
  const dmyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2}|\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const rawYear = Number(dmyMatch[3]);
    const year = dmyMatch[3].length === 2 ? (rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear) : rawYear;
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