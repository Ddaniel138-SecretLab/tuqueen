import {
    CommissionRoundingMode,
    CommissionRule,
    EmployeeCommissionInput,
    EmployeeCommissionResult,
    MonthlyRevenueInput,
} from "@/types/hr";
import { DEFAULT_COMMISSION_ROUNDING_MODE } from "./constants";
import {
    evaluateEmployeeRuleEligibility,
    getStandardWorkDaysForMonth,
    normalizeLookupKey,
    roundCommissionAmount,
    sanitizeWorkDays,
} from "./guards-and-rounding";
import { distributePoolShare } from "./pool-distribution";
import {
    calculateGrossPoolFromRevenue,
    resolveBranchRevenue,
    resolveCompanyTotalRevenue,
} from "./revenue-source";

export interface CalculateMonthlyCommissionsParams {
    yearMonth: string;
    employees: EmployeeCommissionInput[];
    rules: CommissionRule[];
    revenues: MonthlyRevenueInput;
    standardWorkDaysOverride?: number | null;
    roundingMode?: CommissionRoundingMode;
}

export interface CalculateMonthlyCommissionsOutput {
    yearMonth: string;
    standardWorkDays: number;
    companyTotalRevenue: number;
    totalCommissionPayout: number;
    results: EmployeeCommissionResult[];
    /** Cảnh báo dữ liệu thiếu (VD: nhân viên chưa gắn chi nhánh hoặc chi nhánh chưa nhập doanh thu) */
    warnings: string[];
}

export function calculateMonthlyCommissions({
    yearMonth,
    employees,
    rules,
    revenues,
    standardWorkDaysOverride,
    roundingMode = DEFAULT_COMMISSION_ROUNDING_MODE,
}: CalculateMonthlyCommissionsParams): CalculateMonthlyCommissionsOutput {
    const standardWorkDays = getStandardWorkDaysForMonth(yearMonth, standardWorkDaysOverride);
    const companyTotalRevenue = resolveCompanyTotalRevenue(revenues);
    const warningsSet = new Set<string>();

    // Map chức vụ -> quy tắc đang active
    const activeRuleByPosition = new Map<string, CommissionRule>();
    for (const rule of rules) {
        if (rule.isActive) {
            activeRuleByPosition.set(normalizeLookupKey(rule.position), rule);
        }
    }

    const enteredBranchKeys = new Set(
        Object.keys(revenues.branchRevenues ?? {}).map((k) => normalizeLookupKey(k))
    );

    // Tiền xử lý tính hợp lệ & gom nhóm mẫu số cho các quy tắc chia quỹ (BRANCH / COMPANY)
    // Key nhóm:
    // - BRANCH_REVENUE  -> `BRANCH::${posKey}::${branchKey}`
    // - COMPANY_REVENUE -> `COMPANY::${posKey}`
    const groupStats = new Map<
        string,
        { eligibleCount: number; totalWorkDays: number }
    >();

    const evaluatedEmployees = employees.map((emp) => {
        const posKey = normalizeLookupKey(emp.position);
        const rule = activeRuleByPosition.get(posKey) ?? null;
        if (!rule) {
            return {
                emp,
                rule: null,
                eligible: false,
                reason:
                    emp.isEligible === false
                        ? emp.ineligibleReason || "Không thuộc diện hưởng hoa hồng kỳ này"
                        : "Chức vụ chưa khai báo hoặc đang tạm ngưng hoa hồng",
                cleanWorkDays: sanitizeWorkDays(emp.actualWorkDays),
                groupKey: null as string | null,
            };
        }

        const check = evaluateEmployeeRuleEligibility(emp, rule);
        if (!check.eligible && emp.isEligible !== false && check.reason) {
            if (rule.revenueSource === "BRANCH_REVENUE" && !normalizeLookupKey(emp.branch)) {
                warningsSet.add(
                    `Nhân viên ${emp.fullName} (${emp.employeeCode}) giữ chức vụ "${emp.position}" tính theo chi nhánh nhưng chưa có thông tin Chi nhánh.`
                );
            }
        }

        let groupKey: string | null = null;
        if (rule.revenueSource === "BRANCH_REVENUE") {
            const branchKey = normalizeLookupKey(emp.branch);
            groupKey = `BRANCH::${posKey}::${branchKey}`;
            if (check.eligible && branchKey && !enteredBranchKeys.has(branchKey)) {
                warningsSet.add(`Chi nhánh "${emp.branch}" chưa được nhập doanh thu tháng ${yearMonth}.`);
            }
        } else if (rule.revenueSource === "COMPANY_REVENUE") {
            groupKey = `COMPANY::${posKey}`;
        }

        if (check.eligible && groupKey) {
            const current = groupStats.get(groupKey) ?? { eligibleCount: 0, totalWorkDays: 0 };
            current.eligibleCount += 1;
            current.totalWorkDays =
                Math.round((current.totalWorkDays + check.cleanWorkDays) * 100) / 100;
            groupStats.set(groupKey, current);
        }

        return {
            emp,
            rule,
            eligible: check.eligible,
            reason: check.reason,
            cleanWorkDays: check.cleanWorkDays,
            groupKey,
        };
    });

    // Tính hoa hồng cho từng nhân viên
    const results: EmployeeCommissionResult[] = evaluatedEmployees.map(
        ({ emp, rule, eligible, reason, cleanWorkDays, groupKey }) => {
            if (!rule) {
                return {
                    employeeId: emp.employeeId,
                    commissionAmount: 0,
                    appliedRuleId: null,
                    appliedRevenueSource: null,
                    appliedWorkDaysMode: null,
                    referenceRevenue: 0,
                    groupPoolAmount: 0,
                    eligibleGroupCount: 0,
                    totalGroupWorkDays: 0,
                    standardWorkDays,
                    workDaysMultiplier: 0,
                    explanation: reason || "Không áp dụng hoa hồng",
                };
            }

            if (!eligible) {
                return {
                    employeeId: emp.employeeId,
                    commissionAmount: 0,
                    appliedRuleId: rule.id,
                    appliedRevenueSource: rule.revenueSource,
                    appliedWorkDaysMode: rule.workDaysMode,
                    referenceRevenue: 0,
                    groupPoolAmount: 0,
                    eligibleGroupCount: groupKey ? (groupStats.get(groupKey)?.eligibleCount ?? 0) : 0,
                    totalGroupWorkDays: groupKey ? (groupStats.get(groupKey)?.totalWorkDays ?? 0) : 0,
                    standardWorkDays,
                    workDaysMultiplier: 0,
                    explanation: reason || "Không đủ điều kiện hưởng kỳ này",
                };
            }

            // Xác định doanh thu tham chiếu
            let referenceRevenue = 0;
            if (rule.revenueSource === "BRANCH_REVENUE") {
                referenceRevenue = resolveBranchRevenue(emp.branch, revenues);
            } else if (rule.revenueSource === "COMPANY_REVENUE") {
                referenceRevenue = companyTotalRevenue;
            } else {
                referenceRevenue = Math.max(0, emp.individualRevenue ?? 0);
            }

            const { poolAmount, passedThreshold } = calculateGrossPoolFromRevenue(
                referenceRevenue,
                rule
            );

            if (!passedThreshold) {
                return {
                    employeeId: emp.employeeId,
                    commissionAmount: 0,
                    appliedRuleId: rule.id,
                    appliedRevenueSource: rule.revenueSource,
                    appliedWorkDaysMode: rule.workDaysMode,
                    referenceRevenue,
                    groupPoolAmount: 0,
                    eligibleGroupCount: groupKey ? (groupStats.get(groupKey)?.eligibleCount ?? 1) : 1,
                    totalGroupWorkDays: groupKey
                        ? (groupStats.get(groupKey)?.totalWorkDays ?? cleanWorkDays)
                        : cleanWorkDays,
                    standardWorkDays,
                    workDaysMultiplier: 0,
                    explanation: `Doanh thu (${referenceRevenue.toLocaleString("vi-VN")}đ) chưa đạt ngưỡng tối thiểu (${rule.minRevenueThreshold.toLocaleString("vi-VN")}đ)`,
                };
            }

            const stats = groupKey
                ? (groupStats.get(groupKey) ?? { eligibleCount: 1, totalWorkDays: cleanWorkDays })
                : { eligibleCount: 1, totalWorkDays: cleanWorkDays };

            const distributed = distributePoolShare({
                poolAmount,
                workDaysMode: rule.workDaysMode,
                employeeWorkDays: cleanWorkDays,
                standardWorkDays,
                eligibleGroupCount: stats.eligibleCount,
                totalGroupWorkDays: stats.totalWorkDays,
            });

            const finalAmount = roundCommissionAmount(distributed.rawAmount, roundingMode);

            return {
                employeeId: emp.employeeId,
                commissionAmount: finalAmount,
                appliedRuleId: rule.id,
                appliedRevenueSource: rule.revenueSource,
                appliedWorkDaysMode: rule.workDaysMode,
                referenceRevenue,
                groupPoolAmount: Math.round(poolAmount),
                eligibleGroupCount: stats.eligibleCount,
                totalGroupWorkDays: stats.totalWorkDays,
                standardWorkDays,
                workDaysMultiplier: distributed.multiplier,
                explanation: distributed.formulaNote,
            };
        }
    );

    const totalCommissionPayout = results.reduce((sum, r) => sum + r.commissionAmount, 0);

    return {
        yearMonth,
        standardWorkDays,
        companyTotalRevenue,
        totalCommissionPayout,
        results,
        warnings: Array.from(warningsSet),
    };
}