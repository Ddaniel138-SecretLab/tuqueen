import { CommissionWorkDaysMode } from "@/types/hr";

export interface PoolDistributionParams {
    poolAmount: number;
    workDaysMode: CommissionWorkDaysMode;
    employeeWorkDays: number;
    standardWorkDays: number;
    eligibleGroupCount: number;
    totalGroupWorkDays: number;
}

export interface PoolDistributionResult {
    rawAmount: number;
    multiplier: number;
    formulaNote: string;
}

/** Chia quỹ hoa hồng cho 1 nhân viên đạt điều kiện theo chiến lược đã chọn */
export function distributePoolShare({
    poolAmount,
    workDaysMode,
    employeeWorkDays,
    standardWorkDays,
    eligibleGroupCount,
    totalGroupWorkDays,
}: PoolDistributionParams): PoolDistributionResult {
    if (poolAmount <= 0 || eligibleGroupCount <= 0) {
        return { rawAmount: 0, multiplier: 0, formulaNote: "Quỹ hoa hồng bằng 0" };
    }

    const baseSharePerPerson = poolAmount / eligibleGroupCount;
    const safeStandardDays = Math.max(1, standardWorkDays);

    switch (workDaysMode) {
        case "NONE":
        case "MIN_THRESHOLD": {
            return {
                rawAmount: baseSharePerPerson,
                multiplier: 1,
                formulaNote: `Chia đều quỹ cho ${eligibleGroupCount} NV đạt chuẩn (100% suất)`,
            };
        }

        case "PRORATE_STANDARD_CAPPED": {
            const ratio = Math.min(1, employeeWorkDays / safeStandardDays);
            return {
                rawAmount: baseSharePerPerson * ratio,
                multiplier: Math.round(ratio * 10000) / 10000,
                formulaNote: `Định mức × (${employeeWorkDays}/${safeStandardDays} công, tối đa 100%)`,
            };
        }

        case "PRORATE_STANDARD_UNCAPPED": {
            const ratio = employeeWorkDays / safeStandardDays;
            return {
                rawAmount: baseSharePerPerson * ratio,
                multiplier: Math.round(ratio * 10000) / 10000,
                formulaNote: `Định mức × (${employeeWorkDays}/${safeStandardDays} công, tính cả tăng ca)`,
            };
        }

        case "ACTUAL_POOL_SHARE": {
            if (totalGroupWorkDays <= 0) {
                return { rawAmount: 0, multiplier: 0, formulaNote: "Tổng công thực tế nhóm bằng 0" };
            }
            const shareRatio = employeeWorkDays / totalGroupWorkDays;
            return {
                rawAmount: poolAmount * shareRatio,
                multiplier: Math.round(shareRatio * 10000) / 10000,
                formulaNote: `Quỹ nhóm × (${employeeWorkDays}/${totalGroupWorkDays} tổng công thực tế)`,
            };
        }
    }
}