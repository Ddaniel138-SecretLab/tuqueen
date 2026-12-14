import { CutoffPreset } from "@/types/payroll";

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getStandardWorkdays(year: number, month: number): number {
  const days = getDaysInMonth(year, month);
  return Math.max(0, days - 4);
}

export function resolveCutoffDate(
  preset: CutoffPreset,
  payrollYear: number,
  payrollMonth: number,
  customIsoDate?: string
): string {
  if (preset === "CUSTOM" && customIsoDate) {
    return customIsoDate;
  }
  if (preset === "TODAY") {
    return toIsoDate(new Date());
  }
  if (preset === "YEAR_END") {
    return `${payrollYear}-12-31`;
  }
  const lastDay = getDaysInMonth(payrollYear, payrollMonth);
  return `${payrollYear}-${String(payrollMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

export function resolveEffectiveStartDate(
  joinDate: string,
  leaveDate: string | null,
  rejoinDate: string | null
): string {
  if (rejoinDate && (!leaveDate || rejoinDate > leaveDate)) {
    return rejoinDate;
  }
  return joinDate;
}

export function calculateTenureMonths(startIsoDate: string, cutoffIsoDate: string): number {
  if (!startIsoDate || !cutoffIsoDate || cutoffIsoDate < startIsoDate) {
    return 0;
  }

  const [sYear, sMonth, sDay] = startIsoDate.split("-").map(Number);
  const [cYear, cMonth, cDay] = cutoffIsoDate.split("-").map(Number);

  let months = (cYear - sYear) * 12 + (cMonth - sMonth);
  const cutoffLastDay = getDaysInMonth(cYear, cMonth);
  const isCutoffEndOfMonth = cDay === cutoffLastDay;

  if (cDay < sDay && !(isCutoffEndOfMonth && sDay > cutoffLastDay)) {
    months -= 1;
  }

  return Math.max(0, months);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}