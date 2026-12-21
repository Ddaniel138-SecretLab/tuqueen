import { sql } from "@/lib/db";
import {
    DEFAULT_PAYROLL_POLICY,
    getTodayIsoDate,
    resolveMonthScheduleDates,
} from "@/app/helpers/payroll-rules";
import { DEFAULT_COMMISSION_REVENUE_SOURCE } from "@/app/helpers/commission/constants";
import {
    CommissionRevenueSource,
    CommissionRule,
    CommissionWorkDaysMode,
    PayrollAuditAction,
    PayrollAuditEntityType,
    PayrollMonthlySnapshot,
    PayrollPolicySettings,
    ScheduleMonthOffset,
    SeniorityTier,
} from "@/types/hr";

function asRecord(input: unknown): Record<string, unknown> {
    if (input && typeof input === "object" && !Array.isArray(input)) {
        return input as Record<string, unknown>;
    }
    return {};
}

export async function recordPayrollAuditLog(params: {
    entityType: PayrollAuditEntityType;
    entityId: string;
    entityLabel: string;
    action: PayrollAuditAction;
    beforeState: unknown;
    afterState: unknown;
    summary: string;
}) {
    await sql`
    INSERT INTO payroll_rule_audit_logs (
      entity_type, entity_id, entity_label, action, before_state, after_state, summary
    ) VALUES (
      ${params.entityType},
      ${params.entityId},
      ${params.entityLabel},
      ${params.action},
      ${params.beforeState === undefined ? null : JSON.stringify(params.beforeState)}::jsonb,
      ${params.afterState === undefined ? null : JSON.stringify(params.afterState)}::jsonb,
      ${params.summary}
    )
  `;
}

function normalizeCommissionRevenueSource(raw: unknown): CommissionRevenueSource {
    const val = String(raw ?? "");
    if (
        val === "BRANCH_REVENUE" ||
        val === "COMPANY_REVENUE" ||
        val === "INDIVIDUAL_REVENUE"
    ) {
        return val;
    }
    return DEFAULT_COMMISSION_REVENUE_SOURCE;
}

function normalizeCommissionWorkDaysMode(raw: unknown): CommissionWorkDaysMode {
    const val = String(raw ?? "NONE");
    if (val === "PRORATE_STANDARD") {
        // Tương thích ngược với các bản ghi snapshot cũ trước khi tách CAPPED / UNCAPPED
        return "PRORATE_STANDARD_CAPPED";
    }
    if (
        val === "NONE" ||
        val === "MIN_THRESHOLD" ||
        val === "PRORATE_STANDARD_CAPPED" ||
        val === "PRORATE_STANDARD_UNCAPPED" ||
        val === "ACTUAL_POOL_SHARE"
    ) {
        return val;
    }
    return "NONE";
}

export function mapCommissionRuleRow(row: unknown): CommissionRule {
    const r = asRecord(row);
    const workDaysMode = normalizeCommissionWorkDaysMode(
        r.work_days_mode ?? r.workDaysMode
    );
    const revenueSource = normalizeCommissionRevenueSource(
        r.revenue_source ?? r.revenueSource
    );
    const calcRaw = String(r.calculation_type ?? r.calculationType ?? "PERCENT_REVENUE");

    return {
        id: String(r.id ?? ""),
        position: String(r.position ?? ""),
        revenueSource,
        calculationType: calcRaw === "FIXED_AMOUNT" ? "FIXED_AMOUNT" : "PERCENT_REVENUE",
        commissionRate: Number(r.commission_rate ?? r.commissionRate ?? 0),
        fixedAmount: Number(r.fixed_amount ?? r.fixedAmount ?? 0),
        minRevenueThreshold: Number(r.min_revenue_threshold ?? r.minRevenueThreshold ?? 0),
        workDaysMode,
        minWorkDays: Number(r.min_work_days ?? r.minWorkDays ?? 0),
        note: r.note ? String(r.note) : null,
        isActive: Boolean(r.is_active ?? r.isActive ?? true),
        updatedAt: r.updated_at ? String(r.updated_at) : r.updatedAt ? String(r.updatedAt) : undefined,
    };
}

export function mapSeniorityTierRow(row: unknown): SeniorityTier {
    const r = asRecord(row);
    const rawMax = r.max_months !== undefined ? r.max_months : r.maxMonths;

    return {
        id: String(r.id ?? ""),
        name: String(r.name ?? ""),
        minMonths: Number(r.min_months ?? r.minMonths ?? 0),
        maxMonths: rawMax === null || rawMax === undefined ? null : Number(rawMax),
        bonusPercentBaseSalary: Number(
            r.bonus_percent_base_salary ?? r.bonusPercentBaseSalary ?? 0
        ),
        note: r.note ? String(r.note) : null,
        updatedAt: r.updated_at ? String(r.updated_at) : r.updatedAt ? String(r.updatedAt) : undefined,
    };
}

function clampDay(val: unknown, fallback: number): number {
    const num = Number(val ?? fallback);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(31, Math.max(1, Math.floor(num)));
}

function clampOffset(val: unknown, fallback: ScheduleMonthOffset): ScheduleMonthOffset {
    const num = Number(val ?? fallback);
    return num === 1 ? 1 : num === 0 ? 0 : fallback;
}

export function normalizePolicySettings(raw: unknown): PayrollPolicySettings {
    const src = asRecord(raw);

    const baseDateVal = src.seniority_base_date ?? src.seniorityBaseDate;
    const countingModeVal = src.seniority_counting_mode ?? src.seniorityCountingMode;
    const rejoinVal = src.seniority_rejoin_policy ?? src.seniorityRejoinPolicy;
    const resignedVal = src.seniority_resigned_policy ?? src.seniorityResignedPolicy;
    const updatedVal = src.updated_at ?? src.updatedAt;

    return {
        seniorityBaseDate:
            baseDateVal === "officialJoinDate" ? "officialJoinDate" : "joinDate",
        seniorityCountingMode:
            countingModeVal === "CALENDAR_MONTH" ? "CALENDAR_MONTH" : "EXACT_DAY",
        seniorityRejoinPolicy:
            rejoinVal === "keep_original" ? "keep_original" : "rejoin_reset",
        seniorityResignedPolicy:
            resignedVal === "paid_if_eligible" ? "paid_if_eligible" : "exclude_resigned",

        commissionCutoffDay: clampDay(
            src.commission_cutoff_day ?? src.commissionCutoffDay,
            DEFAULT_PAYROLL_POLICY.commissionCutoffDay
        ),
        commissionCutoffMonthOffset: clampOffset(
            src.commission_cutoff_month_offset ?? src.commissionCutoffMonthOffset,
            DEFAULT_PAYROLL_POLICY.commissionCutoffMonthOffset
        ),
        commissionPayoutDay: clampDay(
            src.commission_payout_day ?? src.commissionPayoutDay,
            DEFAULT_PAYROLL_POLICY.commissionPayoutDay
        ),
        commissionPayoutMonthOffset: clampOffset(
            src.commission_payout_month_offset ?? src.commissionPayoutMonthOffset,
            DEFAULT_PAYROLL_POLICY.commissionPayoutMonthOffset
        ),

        seniorityCutoffDay: clampDay(
            src.seniority_cutoff_day ?? src.seniorityCutoffDay,
            DEFAULT_PAYROLL_POLICY.seniorityCutoffDay
        ),
        seniorityCutoffMonthOffset: clampOffset(
            src.seniority_cutoff_month_offset ?? src.seniorityCutoffMonthOffset,
            DEFAULT_PAYROLL_POLICY.seniorityCutoffMonthOffset
        ),
        seniorityPayoutDay: clampDay(
            src.seniority_payout_day ?? src.seniorityPayoutDay,
            DEFAULT_PAYROLL_POLICY.seniorityPayoutDay
        ),
        seniorityPayoutMonthOffset: clampOffset(
            src.seniority_payout_month_offset ?? src.seniorityPayoutMonthOffset,
            DEFAULT_PAYROLL_POLICY.seniorityPayoutMonthOffset
        ),
        updatedAt: typeof updatedVal === "string" ? updatedVal : undefined,
    };
}

export async function getCurrentMasterRules(): Promise<{
    commissionRules: CommissionRule[];
    seniorityTiers: SeniorityTier[];
    policy: PayrollPolicySettings;
}> {
    const [ruleRows, tierRows, policyRows] = await Promise.all([
        sql`SELECT * FROM commission_rules ORDER BY position ASC`,
        sql`SELECT * FROM seniority_tiers ORDER BY min_months ASC`,
        sql`SELECT * FROM payroll_policy_settings WHERE id = 1 LIMIT 1`,
    ]);

    return {
        commissionRules: ruleRows.map(mapCommissionRuleRow),
        seniorityTiers: tierRows.map(mapSeniorityTierRow),
        policy: normalizePolicySettings(policyRows[0]),
    };
}

export function mapSnapshotRow(row: unknown): PayrollMonthlySnapshot {
    const r = asRecord(row);
    const month = String(r.month ?? "");
    const rawComm = Array.isArray(r.commission_rules_snapshot)
        ? r.commission_rules_snapshot.map(mapCommissionRuleRow)
        : [];
    const rawTiers = Array.isArray(r.seniority_tiers_snapshot)
        ? r.seniority_tiers_snapshot.map(mapSeniorityTierRow)
        : [];
    const policy = normalizePolicySettings(r.policy_snapshot);
    const fallbackDates = resolveMonthScheduleDates(month, policy);

    const rawRevenues = asRecord(r.revenues_snapshot);
    const revenuesSnapshot =
        rawRevenues && typeof rawRevenues.yearMonth === "string"
            ? {
                  yearMonth: String(rawRevenues.yearMonth),
                  branchRevenues: asRecord(rawRevenues.branchRevenues) as Record<string, number>,
                  extraCompanyRevenue:
                      rawRevenues.extraCompanyRevenue !== undefined
                          ? Number(rawRevenues.extraCompanyRevenue)
                          : undefined,
                  companyTotalRevenueOverride:
                      rawRevenues.companyTotalRevenueOverride !== null &&
                      rawRevenues.companyTotalRevenueOverride !== undefined
                          ? Number(rawRevenues.companyTotalRevenueOverride)
                          : null,
              }
            : null;
    const roundingMode = r.rounding_mode === "ROUND_THOUSAND" ? "ROUND_THOUSAND" : "EXACT_UNIT";

    return {
        month,
        commissionRules: rawComm,
        seniorityTiers: rawTiers,
        policy,
        revenuesSnapshot,
        roundingMode,
        commissionCutoffDate: r.commission_cutoff_date
            ? String(r.commission_cutoff_date)
            : fallbackDates.commissionCutoffDate,
        commissionPayoutDate: r.commission_payout_date
            ? String(r.commission_payout_date)
            : fallbackDates.commissionPayoutDate,
        seniorityCutoffDate: r.seniority_cutoff_date
            ? String(r.seniority_cutoff_date)
            : fallbackDates.seniorityCutoffDate,
        seniorityPayoutDate: r.seniority_payout_date
            ? String(r.seniority_payout_date)
            : fallbackDates.seniorityPayoutDate,
        isLocked: Boolean(r.is_locked),
        isSkipped: Boolean(r.is_skipped),
        note: r.note ? String(r.note) : null,
        createdAt: r.created_at ? String(r.created_at) : undefined,
        updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    };
}

/**
 * Snapshot thông minh theo 2 mốc Cut-off độc lập:
 * - Chưa qua ngày chốt Hoa hồng: cập nhật phần Hoa hồng theo khung mới nhất.
 * - Chưa qua ngày chốt Thâm niên: cập nhật phần Thâm niên theo khung mới nhất.
 * - Đã qua ngày chốt hoặc đã khóa sổ: giữ nguyên bản chụp đã đóng băng.
 */
export async function resolveMonthSnapshotForCalculation(
    month: string,
    forceSync = false
): Promise<PayrollMonthlySnapshot> {
    const master = await getCurrentMasterRules();
    const masterDates = resolveMonthScheduleDates(month, master.policy);
    const todayIso = getTodayIsoDate();

    const existingRows = await sql`
    SELECT * FROM payroll_monthly_snapshots WHERE month = ${month} LIMIT 1
  `;

    if (existingRows.length === 0) {
        const inserted = await sql`
      INSERT INTO payroll_monthly_snapshots (
        month,
        commission_rules_snapshot,
        seniority_tiers_snapshot,
        policy_snapshot,
        commission_cutoff_date,
        commission_payout_date,
        seniority_cutoff_date,
        seniority_payout_date,
        is_locked
      ) VALUES (
        ${month},
        ${JSON.stringify(master.commissionRules)}::jsonb,
        ${JSON.stringify(master.seniorityTiers)}::jsonb,
        ${JSON.stringify(master.policy)}::jsonb,
        ${masterDates.commissionCutoffDate},
        ${masterDates.commissionPayoutDate},
        ${masterDates.seniorityCutoffDate},
        ${masterDates.seniorityPayoutDate},
        FALSE
      )
      RETURNING *
    `;
        const snapshot = mapSnapshotRow(inserted[0]);

        await recordPayrollAuditLog({
            entityType: "MONTHLY_SNAPSHOT",
            entityId: month,
            entityLabel: `Snapshot kỳ ${month}`,
            action: "CREATE",
            beforeState: null,
            afterState: snapshot,
            summary: `Tạo snapshot kỳ ${month} (Chốt HH: ${snapshot.commissionCutoffDate}, Chốt TN: ${snapshot.seniorityCutoffDate}).`,
        });

        return snapshot;
    }

    const currentSnap = mapSnapshotRow(existingRows[0]);
    if (currentSnap.isLocked && !forceSync) {
        return currentSnap;
    }

    const commissionOpen = forceSync || todayIso <= currentSnap.commissionCutoffDate;
    const seniorityOpen = forceSync || todayIso <= currentSnap.seniorityCutoffDate;

    if (!commissionOpen && !seniorityOpen) {
        return currentSnap;
    }

    const nextCommRules = commissionOpen ? master.commissionRules : currentSnap.commissionRules;
    const nextCommCutoff = commissionOpen
        ? masterDates.commissionCutoffDate
        : currentSnap.commissionCutoffDate;
    const nextCommPayout = commissionOpen
        ? masterDates.commissionPayoutDate
        : currentSnap.commissionPayoutDate;

    const nextSeniorityTiers = seniorityOpen
        ? master.seniorityTiers
        : currentSnap.seniorityTiers;
    const nextPolicy = seniorityOpen ? master.policy : currentSnap.policy;
    const nextSenCutoff = seniorityOpen
        ? masterDates.seniorityCutoffDate
        : currentSnap.seniorityCutoffDate;
    const nextSenPayout = seniorityOpen
        ? masterDates.seniorityPayoutDate
        : currentSnap.seniorityPayoutDate;

    const updated = await sql`
    UPDATE payroll_monthly_snapshots
    SET
      commission_rules_snapshot = ${JSON.stringify(nextCommRules)}::jsonb,
      seniority_tiers_snapshot = ${JSON.stringify(nextSeniorityTiers)}::jsonb,
      policy_snapshot = ${JSON.stringify(nextPolicy)}::jsonb,
      commission_cutoff_date = ${nextCommCutoff},
      commission_payout_date = ${nextCommPayout},
      seniority_cutoff_date = ${nextSenCutoff},
      seniority_payout_date = ${nextSenPayout},
      updated_at = NOW()
    WHERE month = ${month}
    RETURNING *
  `;

    const nextSnapshot = mapSnapshotRow(updated[0]);

    if (forceSync) {
        await recordPayrollAuditLog({
            entityType: "MONTHLY_SNAPSHOT",
            entityId: month,
            entityLabel: `Snapshot kỳ ${month}`,
            action: "SNAPSHOT_SYNC",
            beforeState: currentSnap,
            afterState: nextSnapshot,
            summary: `Đồng bộ thủ công snapshot kỳ ${month} theo khung chính sách hiện hành.`,
        });
    }

    return nextSnapshot;
}