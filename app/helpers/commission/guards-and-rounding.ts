import { CommissionRoundingMode, CommissionRule, EmployeeCommissionInput } from "@/types/hr";
import { MAX_VALID_WORK_DAYS } from "./constants";

/** Chuẩn hóa key chuỗi (chức vụ / tên chi nhánh) để so khớp không lệch hoa thường hay khoảng trắng */
export function normalizeLookupKey(value: string | null | undefined): string {
    return (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Chuẩn hóa ngày công thực tế (hỗ trợ số lẻ 0.25, 0.5 và tăng ca tới MAX_VALID_WORK_DAYS) */
export function sanitizeWorkDays(rawWorkDays: number): number {
    if (!Number.isFinite(rawWorkDays) || rawWorkDays <= 0) return 0;
    const clamped = Math.min(rawWorkDays, MAX_VALID_WORK_DAYS);
    return Math.round(clamped * 100) / 100;
}

/**
 * Tính ngày công chuẩn của kỳ lương YYYY-MM theo quy tắc: Số ngày trong tháng - 4
 * (Tháng 31 ngày -> 27; Tháng 30 ngày -> 26; Tháng 2 thường -> 24; Tháng 2 nhuận -> 25)
 */
export function getStandardWorkDaysForMonth(
    yearMonth: string,
    overrideStandardDays?: number | null
): number {
    if (overrideStandardDays && overrideStandardDays > 0) {
        return overrideStandardDays;
    }
    const match = /^(\d{4})-(\d{2})$/.exec(yearMonth.trim());
    if (!match) return 26;

    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) return 26;

    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return Math.max(1, daysInMonth - 4);
}

/** Làm tròn tiền hoa hồng theo cấu hình */
export function roundCommissionAmount(
    amount: number,
    mode: CommissionRoundingMode = "EXACT_UNIT"
): number {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    if (mode === "ROUND_THOUSAND") {
        return Math.round(amount / 1000) * 1000;
    }
    return Math.round(amount);
}

/** Kiểm tra 1 nhân viên có đủ điều kiện nằm trong mẫu số chia quỹ của quy tắc hay không */
export function evaluateEmployeeRuleEligibility(
    employee: EmployeeCommissionInput,
    rule: CommissionRule
): { eligible: boolean; reason?: string; cleanWorkDays: number } {
    const cleanWorkDays = sanitizeWorkDays(employee.actualWorkDays);

    if (employee.isEligible === false) {
        return {
            eligible: false,
            reason: employee.ineligibleReason || "Không thuộc diện hưởng hoa hồng kỳ này",
            cleanWorkDays,
        };
    }

    if (rule.revenueSource === "BRANCH_REVENUE" && !normalizeLookupKey(employee.branch)) {
        return {
            eligible: false,
            reason: "Nhân viên chưa được gắn Chi nhánh",
            cleanWorkDays,
        };
    }

    if (rule.workDaysMode === "MIN_THRESHOLD" && cleanWorkDays < rule.minWorkDays) {
        return {
            eligible: false,
            reason: `Chưa đạt ngày công tối thiểu (${cleanWorkDays}/${rule.minWorkDays} công)`,
            cleanWorkDays,
        };
    }

    if (
        (rule.workDaysMode === "PRORATE_STANDARD_CAPPED" ||
            rule.workDaysMode === "PRORATE_STANDARD_UNCAPPED" ||
            rule.workDaysMode === "ACTUAL_POOL_SHARE") &&
        cleanWorkDays <= 0
    ) {
        return {
            eligible: false,
            reason: "Ngày công thực tế bằng 0",
            cleanWorkDays,
        };
    }

    return { eligible: true, cleanWorkDays };
}