import {
    CommissionRule,
    CommissionRuleUpsertPayload,
    Employee,
    PayrollPolicySettings,
    ScheduleMonthOffset,
    SeniorityTier,
    SeniorityTierUpsertPayload,
} from "@/types/hr";

export const DEFAULT_PAGE_SIZE = 30;
export const MONTHLY_STANDARD_OFF_DAYS = 4;

export const DEFAULT_PAYROLL_POLICY: PayrollPolicySettings = {
    seniorityBaseDate: "joinDate",
    seniorityCountingMode: "EXACT_DAY",
    seniorityRejoinPolicy: "rejoin_reset",
    seniorityResignedPolicy: "exclude_resigned",
    commissionCutoffDay: 31,
    commissionCutoffMonthOffset: 0,
    commissionPayoutDay: 5,
    commissionPayoutMonthOffset: 1,
    seniorityCutoffDay: 31,
    seniorityCutoffMonthOffset: 0,
    seniorityPayoutDay: 5,
    seniorityPayoutMonthOffset: 1,
};

/**
 * Kiểm tra năm nhuận dương lịch.
 */
export function isLeapYear(year: number): boolean {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Trả về tổng số ngày dương lịch của tháng (28, 29, 30 hoặc 31).
 */
export function getDaysInMonth(year: number, month1To12: number): number {
    switch (month1To12) {
        case 2:
            return isLeapYear(year) ? 29 : 28;
        case 4:
        case 6:
        case 9:
        case 11:
            return 30;
        default:
            return 31;
    }
}

export function isValidYearMonth(yearMonth: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth.trim());
}

export function parseYearMonth(yearMonth: string): { year: number; month: number } | null {
    const [yStr, mStr] = yearMonth.split("-");
    const year = Number(yStr);
    const month = Number(mStr);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return null;
    }
    return { year, month };
}

/**
 * Lấy số ngày dương lịch của kỳ YYYY-MM (28, 29, 30 hoặc 31).
 */
export function getCalendarDaysForYearMonth(yearMonth: string): number {
    const parsed = parseYearMonth(yearMonth);
    if (!parsed) return 30;
    return getDaysInMonth(parsed.year, parsed.month);
}

/**
 * Công thức Ngày công chuẩn của kỳ YYYY-MM = (Số ngày trong tháng) - 4.
 * - Tháng 31 ngày -> 27 công
 * - Tháng 30 ngày -> 26 công
 * - Tháng 2 năm thường (28 ngày) -> 24 công
 * - Tháng 2 năm nhuận (29 ngày) -> 25 công
 */
export function getStandardWorkDaysForMonth(yearMonth: string): number {
    const totalDays = getCalendarDaysForYearMonth(yearMonth);
    return Math.max(1, totalDays - MONTHLY_STANDARD_OFF_DAYS);
}

/**
 * Lấy ngày hiện tại YYYY-MM-DD theo múi giờ Asia/Ho_Chi_Minh (tránh lệch ngày 00:00–06:59 sáng).
 */
export function getTodayIsoDate(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

export function getCurrentYearMonth(): string {
    return getTodayIsoDate().slice(0, 7);
}

export function formatYearMonthLabel(yearMonth: string): string {
    const [year, month] = yearMonth.split("-");
    if (!year || !month) return yearMonth;
    return `Tháng ${month}/${year}`;
}

export function formatIsoDateVi(iso: string | null | undefined): string {
    if (!iso) return "—";
    const [y, m, d] = iso.split("-");
    if (!y || !m || !d) return iso;
    return `${d}/${m}/${y}`;
}

export function formatDayOptionLabel(day: number): string {
    return day >= 31 ? "Ngày cuối tháng (28/29/30/31)" : `Ngày ${day}`;
}

/**
 * Quy đổi (YYYY-MM, dayOfMonth, monthOffset) thành ngày thực tế YYYY-MM-DD.
 * Hỗ trợ nhất quán tháng 28, 29 (năm nhuận), 30 và 31 ngày mà không bao giờ nhảy tháng.
 */
export function resolveCycleIsoDate(
    yearMonth: string,
    dayOfMonth: number,
    monthOffset: ScheduleMonthOffset = 0
): string {
    const parsed = parseYearMonth(yearMonth);
    if (!parsed) return "";

    const totalMonths = parsed.year * 12 + (parsed.month - 1) + monthOffset;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = (totalMonths % 12) + 1;
    const maxDays = getDaysInMonth(targetYear, targetMonth);
    const clampedDay = Math.min(Math.max(1, Math.floor(dayOfMonth || 31)), maxDays);

    return `${String(targetYear).padStart(4, "0")}-${String(targetMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function resolveMonthScheduleDates(
    yearMonth: string,
    policy: PayrollPolicySettings = DEFAULT_PAYROLL_POLICY
) {
    return {
        commissionCutoffDate: resolveCycleIsoDate(
            yearMonth,
            policy.commissionCutoffDay,
            policy.commissionCutoffMonthOffset
        ),
        commissionPayoutDate: resolveCycleIsoDate(
            yearMonth,
            policy.commissionPayoutDay,
            policy.commissionPayoutMonthOffset
        ),
        seniorityCutoffDate: resolveCycleIsoDate(
            yearMonth,
            policy.seniorityCutoffDay,
            policy.seniorityCutoffMonthOffset
        ),
        seniorityPayoutDate: resolveCycleIsoDate(
            yearMonth,
            policy.seniorityPayoutDay,
            policy.seniorityPayoutMonthOffset
        ),
    };
}

function parseIsoParts(iso: string | null | undefined): { y: number; m: number; d: number } | null {
    if (!iso) return null;
    const parts = iso.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return { y: parts[0], m: parts[1], d: parts[2] };
}

export function formatVnd(amount: number): string {
    return `${Math.round(Number(amount || 0)).toLocaleString("vi-VN")} đ`;
}

export function resolveEmployeeSeniorityStartDate(
    employee: Pick<Employee, "joinDate" | "officialJoinDate" | "rejoinDate">,
    policy: PayrollPolicySettings = DEFAULT_PAYROLL_POLICY
): string {
    if (policy.seniorityRejoinPolicy === "rejoin_reset" && employee.rejoinDate) {
        return employee.rejoinDate;
    }
    if (policy.seniorityBaseDate === "officialJoinDate" && employee.officialJoinDate) {
        return employee.officialJoinDate;
    }
    return employee.joinDate;
}

/**
 * Xác định nhân viên có đang ở trạng thái nghỉ việc trong kỳ lương `yearMonth` hay không.
 * - Nhân viên đang nghỉ (`isResigned = true`): nghỉ việc (không tính công chuẩn & hoa hồng),
 *   trừ trường hợp tính bù một kỳ cũ trước ngày `leaveDate`.
 * - Nhân viên đã quay lại làm việc (`isResigned = false`, có `rejoinDate > leaveDate`):
 *   chỉ coi là nghỉ ở các kỳ nằm lọt trong khoảng nghỉ (`leaveDate <= monthEnd && rejoinDate > monthEnd`),
 *   còn từ kỳ có `rejoinDate` trở đi được tính lại bình thường.
 */
export function isEmployeeResignedForPeriod(
    employee: Pick<Employee, "isResigned" | "leaveDate" | "rejoinDate">,
    yearMonth: string
): boolean {
    const monthEndIso = resolveCycleIsoDate(yearMonth, 31, 0);
    if (!monthEndIso) return Boolean(employee.isResigned);

    const leaveDate = employee.leaveDate || null;
    const rejoinDate = employee.rejoinDate || null;

    if (employee.isResigned) {
        if (!leaveDate || leaveDate <= monthEndIso) {
            return true;
        }
        return false;
    }

    if (leaveDate && rejoinDate && rejoinDate > leaveDate) {
        if (leaveDate <= monthEndIso && rejoinDate > monthEndIso) {
            return true;
        }
    }

    return false;
}

/**
 * Tính số tháng thâm niên tính đến mốc Cut-off của kỳ lương (`cutoffDateIso`).
 * - Hỗ trợ cả 2 chế độ: `EXACT_DAY` (tròn ngày, chuẩn hóa ngày cuối tháng 28/29/30/31) và `CALENDAR_MONTH`.
 * - Nếu nhân viên nghỉ việc trước mốc Cut-off, chặn mốc kết thúc tại `leaveDate`.
 */
export function calculateSeniorityMonths(
    employee: Pick<
        Employee,
        "joinDate" | "officialJoinDate" | "rejoinDate" | "leaveDate" | "isResigned"
    >,
    policy: PayrollPolicySettings = DEFAULT_PAYROLL_POLICY,
    cutoffDateIso?: string
): number {
    const startIso = resolveEmployeeSeniorityStartDate(employee, policy);
    const start = parseIsoParts(startIso);
    if (!start) return 0;

    const targetCutoffIso = cutoffDateIso || getTodayIsoDate();
    const effectiveEndIso =
        employee.isResigned && employee.leaveDate && employee.leaveDate < targetCutoffIso
            ? employee.leaveDate
            : targetCutoffIso;

    const end = parseIsoParts(effectiveEndIso);
    if (!end) return 0;
    if (effectiveEndIso < startIso) return 0;

    let months = (end.y - start.y) * 12 + (end.m - start.m);

    if (policy.seniorityCountingMode === "EXACT_DAY") {
        const maxDayInEndMonth = getDaysInMonth(end.y, end.m);
        const normalizedStartDay = Math.min(start.d, maxDayInEndMonth);
        if (end.d < normalizedStartDay) {
            months -= 1;
        }
    }

    return Math.max(0, months);
}

export function isMonthInSeniorityTier(
    months: number,
    tier: Pick<SeniorityTier, "minMonths" | "maxMonths">
): boolean {
    const withinMin = months >= tier.minMonths;
    const withinMax = tier.maxMonths === null || months < tier.maxMonths;
    return withinMin && withinMax;
}

export function matchSeniorityTier(
    months: number,
    tiers: SeniorityTier[]
): SeniorityTier | null {
    const sorted = [...tiers].sort((a, b) => a.minMonths - b.minMonths);
    return sorted.find((tier) => isMonthInSeniorityTier(months, tier)) ?? null;
}

export function calculateSeniorityBonus(
    baseSalary: number,
    tier: SeniorityTier | null,
    employee?: Pick<Employee, "isResigned" | "leaveDate">,
    policy: PayrollPolicySettings = DEFAULT_PAYROLL_POLICY,
    seniorityCutoffDateIso?: string
): number {
    if (!tier || tier.bonusPercentBaseSalary <= 0 || baseSalary <= 0) return 0;

    if (
        employee?.isResigned &&
        policy.seniorityResignedPolicy === "exclude_resigned" &&
        (!seniorityCutoffDateIso ||
            !employee.leaveDate ||
            employee.leaveDate < seniorityCutoffDateIso)
    ) {
        return 0;
    }

    return Math.round((baseSalary * tier.bonusPercentBaseSalary) / 100);
}

export function matchCommissionRule(
    position: string,
    rules: CommissionRule[]
): CommissionRule | null {
    const normPos = position.trim().toLowerCase();
    if (!normPos) return null;

    return (
        rules.find(
            (r) => r.isActive && r.position.trim().toLowerCase() === normPos
        ) ?? null
    );
}

/**
 * Tính hoa hồng đơn lẻ (tương thích ngược cho các màn hình chưa truyền danh sách nhóm):
 * - Hỗ trợ đầy đủ 5 chế độ `CommissionWorkDaysMode` mới.
 * - Với bảng lương tháng đầy đủ (chia quỹ theo Chi nhánh / Toàn công ty), ưu tiên dùng `calculateMonthlyCommissions` trong `app/helpers/commission/calculate-commission.ts`.
 */
export function calculateCommissionAmount(
    revenueAmount: number,
    rule: CommissionRule | null,
    workDays: number,
    standardWorkDays: number
): number {
    if (!rule || !rule.isActive) return 0;

    const safeRevenue = Math.max(0, Math.round(Number(revenueAmount || 0)));
    if (safeRevenue < rule.minRevenueThreshold) return 0;

    const baseCommission =
        rule.calculationType === "FIXED_AMOUNT"
            ? Math.max(0, Math.round(rule.fixedAmount))
            : Math.max(0, Math.round((safeRevenue * rule.commissionRate) / 100));

    if (baseCommission <= 0) return 0;

    const safeStandardDays = standardWorkDays > 0 ? standardWorkDays : 26;
    const actualDays = Number.isFinite(workDays) ? Math.max(0, workDays) : safeStandardDays;

    switch (rule.workDaysMode) {
        case "MIN_THRESHOLD":
            return actualDays >= rule.minWorkDays ? baseCommission : 0;

        case "PRORATE_STANDARD_CAPPED": {
            const ratio = Math.min(1, actualDays / safeStandardDays);
            return Math.round(baseCommission * ratio);
        }

        case "PRORATE_STANDARD_UNCAPPED": {
            const ratio = actualDays / safeStandardDays;
            return Math.round(baseCommission * ratio);
        }

        case "ACTUAL_POOL_SHARE":
        case "NONE":
        default:
            return baseCommission;
    }
}
export function findOverlappingSeniorityTier(
    candidate: { minMonths: number; maxMonths: number | null },
    existingTiers: SeniorityTier[],
    excludeId?: string
): SeniorityTier | null {
    const candEnd = candidate.maxMonths === null ? Number.POSITIVE_INFINITY : candidate.maxMonths;

    for (const tier of existingTiers) {
        if (excludeId && tier.id === excludeId) continue;
        const tierEnd = tier.maxMonths === null ? Number.POSITIVE_INFINITY : tier.maxMonths;
        if (candidate.minMonths < tierEnd && tier.minMonths < candEnd) {
            return tier;
        }
    }
    return null;
}

export function validateCommissionRulePayload(
    payload: CommissionRuleUpsertPayload
): string | null {
    if (!payload.position || !payload.position.trim()) {
        return "Vui lòng nhập hoặc chọn chức vụ áp dụng.";
    }
    if (
        payload.revenueSource !== "BRANCH_REVENUE" &&
        payload.revenueSource !== "COMPANY_REVENUE" &&
        payload.revenueSource !== "INDIVIDUAL_REVENUE"
    ) {
        return "Nguồn doanh thu áp dụng không hợp lệ.";
    }
    if (payload.calculationType === "PERCENT_REVENUE") {
        if (!Number.isFinite(payload.commissionRate) || payload.commissionRate < 0 || payload.commissionRate > 100) {
            return "Tỷ lệ hoa hồng phải nằm trong khoảng 0% – 100%.";
        }
    } else if (!Number.isFinite(payload.fixedAmount) || payload.fixedAmount < 0) {
        return "Mức hoa hồng cố định không được âm.";
    }
    if (!Number.isFinite(payload.minRevenueThreshold) || payload.minRevenueThreshold < 0) {
        return "Ngưỡng doanh thu tối thiểu không được âm.";
    }
    if (payload.workDaysMode === "MIN_THRESHOLD") {
        if (!Number.isFinite(payload.minWorkDays) || payload.minWorkDays < 0 || payload.minWorkDays > 31) {
            return "Số ngày công tối thiểu phải nằm trong khoảng 0 – 31 ngày.";
        }
    }
    return null;
}

export function validateSeniorityTierPayload(
    payload: SeniorityTierUpsertPayload
): string | null {
    if (!payload.name || !payload.name.trim()) {
        return "Vui lòng nhập tên bậc thâm niên.";
    }
    if (!Number.isInteger(payload.minMonths) || payload.minMonths < 0) {
        return "Số tháng tối thiểu phải là số nguyên >= 0.";
    }
    if (payload.maxMonths !== null) {
        if (!Number.isInteger(payload.maxMonths) || payload.maxMonths <= payload.minMonths) {
            return "Số tháng tối đa phải lớn hơn số tháng tối thiểu.";
        }
    }
    if (
        !Number.isFinite(payload.bonusPercentBaseSalary) ||
        payload.bonusPercentBaseSalary < 0 ||
        payload.bonusPercentBaseSalary > 500
    ) {
        return "Tỷ lệ thưởng thâm niên (% lương cơ bản) không hợp lệ.";
    }
    return null;
}