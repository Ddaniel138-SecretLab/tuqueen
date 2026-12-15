import { CommissionRule, MonthlyRevenueInput } from "@/types/hr";
import { normalizeLookupKey } from "./guards-and-rounding";

/** Tính tổng doanh thu toàn công ty từ dữ liệu nhập hàng tháng */
export function resolveCompanyTotalRevenue(revenueInput: MonthlyRevenueInput): number {
    if (
        revenueInput.companyTotalRevenueOverride !== null &&
        revenueInput.companyTotalRevenueOverride !== undefined &&
        Number.isFinite(revenueInput.companyTotalRevenueOverride)
    ) {
        return Math.max(0, Math.round(revenueInput.companyTotalRevenueOverride));
    }

    const branchesSum = Object.values(revenueInput.branchRevenues ?? {}).reduce(
        (sum, val) => sum + (Number.isFinite(val) && val > 0 ? val : 0),
        0
    );
    const extra =
        revenueInput.extraCompanyRevenue && Number.isFinite(revenueInput.extraCompanyRevenue)
            ? Math.max(0, revenueInput.extraCompanyRevenue)
            : 0;

    return Math.round(branchesSum + extra);
}

/** Lấy doanh thu của 1 chi nhánh cụ thể (so khớp không phân biệt hoa thường / khoảng trắng) */
export function resolveBranchRevenue(
    branchName: string | null | undefined,
    revenueInput: MonthlyRevenueInput
): number {
    const targetKey = normalizeLookupKey(branchName);
    if (!targetKey) return 0;

    for (const [key, value] of Object.entries(revenueInput.branchRevenues ?? {})) {
        if (normalizeLookupKey(key) === targetKey) {
            return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
        }
    }
    return 0;
}

/** Tính tổng quỹ hoa hồng (trước khi chia cho từng nhân viên) dựa trên doanh thu & ngưỡng */
export function calculateGrossPoolFromRevenue(
    referenceRevenue: number,
    rule: CommissionRule
): { poolAmount: number; passedThreshold: boolean } {
    const cleanRevenue = Math.max(0, referenceRevenue);
    if (cleanRevenue < rule.minRevenueThreshold) {
        return { poolAmount: 0, passedThreshold: false };
    }

    if (rule.calculationType === "FIXED_AMOUNT") {
        return {
            poolAmount: Math.max(0, rule.fixedAmount),
            passedThreshold: true,
        };
    }

    const rate = Math.max(0, rule.commissionRate);
    return {
        poolAmount: (cleanRevenue * rate) / 100,
        passedThreshold: true,
    };
}