import { sql } from "@/lib/db";
import { calculateMonthlyCommissions } from "@/app/helpers/commission/calculate-commission";
import { normalizeLookupKey } from "@/app/helpers/commission/guards-and-rounding";
import {
  mapCommissionRuleRow,
  recordPayrollAuditLog,
} from "@/app/helpers/payroll-audit.server";
import {
  MonthlyRevenueInput,
  PayrollBackupRecord,
  PayrollBackupScope,
  PayrollMonthlySnapshot,
} from "@/types/hr";

export async function listPeriodBackups(month: string): Promise<PayrollBackupRecord[]> {
  const rows = await sql`
    SELECT id, month, scope, label, record_count, created_at
    FROM payroll_period_backups
    WHERE month = ${month}
    ORDER BY created_at DESC
    LIMIT 200
  `;

  return rows.map((r) => ({
    id: String(r.id),
    month: String(r.month),
    scope: String(r.scope) as PayrollBackupScope,
    label: String(r.label),
    recordCount: Number(r.record_count ?? 0),
    createdAt: String(r.created_at),
  }));
}

export async function createPeriodBackup(params: {
  month: string;
  scope: PayrollBackupScope;
  label: string;
}): Promise<PayrollBackupRecord | null> {
  const [snapRows, payoutRows] = await Promise.all([
    sql`SELECT * FROM payroll_monthly_snapshots WHERE month = ${params.month} LIMIT 1`,
    sql`SELECT * FROM monthly_payroll_payouts WHERE month = ${params.month} ORDER BY employee_code ASC`,
  ]);

  if (payoutRows.length === 0 && snapRows.length === 0) {
    return null;
  }

  const snapshotData = {
    snapshot: snapRows[0] ?? null,
    payouts: payoutRows,
  };

  const inserted = await sql`
    INSERT INTO payroll_period_backups (month, scope, label, record_count, snapshot_data)
    VALUES (
      ${params.month},
      ${params.scope},
      ${params.label},
      ${payoutRows.length},
      ${JSON.stringify(snapshotData)}::jsonb
    )
    RETURNING id, month, scope, label, record_count, created_at
  `;

  const row = inserted[0];
  return {
    id: String(row.id),
    month: String(row.month),
    scope: String(row.scope) as PayrollBackupScope,
    label: String(row.label),
    recordCount: Number(row.record_count ?? 0),
    createdAt: String(row.created_at),
  };
}

export async function restorePeriodBackup(params: {
  month: string;
  backupId: string;
}): Promise<PayrollBackupRecord> {
  const rows = await sql`
    SELECT * FROM payroll_period_backups
    WHERE id = ${params.backupId}::uuid AND month = ${params.month}
    LIMIT 1
  `;
  if (rows.length === 0) {
    throw new Error("Không tìm thấy bản sao lưu cần khôi phục.");
  }

  const backupRow = rows[0];
  const scope = String(backupRow.scope) as PayrollBackupScope;
  const label = String(backupRow.label);
  const data = (backupRow.snapshot_data ?? {}) as {
    snapshot?: Record<string, unknown> | null;
    payouts?: Array<Record<string, unknown>>;
  };
  const savedPayouts = Array.isArray(data.payouts) ? data.payouts : [];

  await createPeriodBackup({
    month: params.month,
    scope,
    label: `Tự động trước khi Rollback về "${label}"`,
  });

  if (scope === "FULL_PAYOUT" && data.snapshot) {
    const s = data.snapshot;
    await sql`
      UPDATE payroll_monthly_snapshots
      SET
        commission_rules_snapshot = ${JSON.stringify(s.commission_rules_snapshot ?? [])}::jsonb,
        seniority_tiers_snapshot = ${JSON.stringify(s.seniority_tiers_snapshot ?? [])}::jsonb,
        policy_snapshot = ${JSON.stringify(s.policy_snapshot ?? {})}::jsonb,
        revenues_snapshot = ${JSON.stringify(s.revenues_snapshot ?? {})}::jsonb,
        updated_at = NOW()
      WHERE month = ${params.month}
    `;
  }

  for (const p of savedPayouts) {
    const empId = String(p.employee_id);
    if (scope === "COMMISSION") {
      await sql`
        UPDATE monthly_payroll_payouts
        SET
          revenue_amount = ${Number(p.revenue_amount ?? 0)},
          work_days = ${Number(p.work_days ?? 0)},
          standard_work_days_snapshot = ${Number(p.standard_work_days_snapshot ?? 0)},
          applied_commission_rule = ${p.applied_commission_rule ? JSON.stringify(p.applied_commission_rule) : null}::jsonb,
          commission_amount = ${Number(p.commission_amount ?? 0)},
          commission_explanation = ${p.commission_explanation ? String(p.commission_explanation) : null},
          total_payout_amount = ${Number(p.commission_amount ?? 0)} + seniority_bonus_amount,
          updated_at = NOW()
        WHERE month = ${params.month} AND employee_id = ${empId}::uuid
      `;
    } else if (scope === "SENIORITY") {
      await sql`
        UPDATE monthly_payroll_payouts
        SET
          base_salary_snapshot = ${Number(p.base_salary_snapshot ?? 0)},
          seniority_months = ${Number(p.seniority_months ?? 0)},
          applied_seniority_tier = ${p.applied_seniority_tier ? JSON.stringify(p.applied_seniority_tier) : null}::jsonb,
          seniority_bonus_amount = ${Number(p.seniority_bonus_amount ?? 0)},
          total_payout_amount = commission_amount + ${Number(p.seniority_bonus_amount ?? 0)},
          updated_at = NOW()
        WHERE month = ${params.month} AND employee_id = ${empId}::uuid
      `;
    } else {
      await sql`
        UPDATE monthly_payroll_payouts
        SET
          base_salary_snapshot = ${Number(p.base_salary_snapshot ?? 0)},
          revenue_amount = ${Number(p.revenue_amount ?? 0)},
          work_days = ${Number(p.work_days ?? 0)},
          standard_work_days_snapshot = ${Number(p.standard_work_days_snapshot ?? 0)},
          applied_commission_rule = ${p.applied_commission_rule ? JSON.stringify(p.applied_commission_rule) : null}::jsonb,
          commission_amount = ${Number(p.commission_amount ?? 0)},
          commission_explanation = ${p.commission_explanation ? String(p.commission_explanation) : null},
          seniority_months = ${Number(p.seniority_months ?? 0)},
          applied_seniority_tier = ${p.applied_seniority_tier ? JSON.stringify(p.applied_seniority_tier) : null}::jsonb,
          seniority_bonus_amount = ${Number(p.seniority_bonus_amount ?? 0)},
          total_payout_amount = ${Number(p.total_payout_amount ?? 0)},
          payment_status = ${String(p.payment_status ?? "PENDING")},
          paid_at = ${p.paid_at ? String(p.paid_at) : null},
          payment_note = ${p.payment_note ? String(p.payment_note) : null},
          updated_at = NOW()
        WHERE month = ${params.month} AND employee_id = ${empId}::uuid
      `;
    }
  }

  await recordPayrollAuditLog({
    entityType: "MONTHLY_SNAPSHOT",
    entityId: params.month,
    entityLabel: `Rollback kỳ ${params.month}`,
    action: "RESTORE",
    beforeState: null,
    afterState: { backupId: params.backupId, scope, label },
    summary: `Khôi phục dữ liệu (${scope}) kỳ ${params.month} về mốc "${label}".`,
  });

  return {
    id: String(backupRow.id),
    month: String(backupRow.month),
    scope,
    label,
    recordCount: Number(backupRow.record_count ?? 0),
    createdAt: String(backupRow.created_at),
  };
}

export async function recalculateMonthCommissions(
  month: string,
  snapshot: PayrollMonthlySnapshot
): Promise<{ standardWorkDays: number; warnings: string[] }> {
  const [payoutRows, empRows] = await Promise.all([
    sql`SELECT * FROM monthly_payroll_payouts WHERE month = ${month}`,
    sql`SELECT id, branch, is_resigned, leave_date FROM employees`,
  ]);

  if (payoutRows.length === 0) {
    return { standardWorkDays: 26, warnings: [] };
  }

  const empMap = new Map<string, Record<string, unknown>>();
  for (const e of empRows) {
    empMap.set(String(e.id), e);
  }

  const ruleById = new Map(snapshot.commissionRules.map((r) => [r.id, r]));
  const ruleByPos = new Map(
    snapshot.commissionRules.filter((r) => r.isActive).map((r) => [normalizeLookupKey(r.position), r])
  );

  const revenues: MonthlyRevenueInput = snapshot.revenuesSnapshot ?? {
    yearMonth: month,
    branchRevenues: {},
  };

  const output = calculateMonthlyCommissions({
    yearMonth: month,
    rules: snapshot.commissionRules,
    revenues,
    roundingMode: snapshot.roundingMode ?? "EXACT_UNIT",
    employees: payoutRows.map((p) => {
      const empId = String(p.employee_id);
      const emp = empMap.get(empId);
      const branch = p.branch ? String(p.branch) : emp?.branch ? String(emp.branch) : null;
      return {
        employeeId: empId,
        employeeCode: String(p.employee_code),
        fullName: String(p.employee_name),
        position: String(p.position),
        branch,
        actualWorkDays: Number(p.work_days ?? 0),
        individualRevenue: Number(p.revenue_amount ?? 0),
      };
    }),
  });

  const resultByEmpId = new Map(output.results.map((r) => [r.employeeId, r]));

  for (const p of payoutRows) {
    const empId = String(p.employee_id);
    const res = resultByEmpId.get(empId);
    if (!res) continue;

    const matchedRule =
      (res.appliedRuleId ? ruleById.get(res.appliedRuleId) : null) ??
      ruleByPos.get(normalizeLookupKey(String(p.position))) ??
      (p.applied_commission_rule ? mapCommissionRuleRow(p.applied_commission_rule) : null);

    const seniorityBonus = Number(p.seniority_bonus_amount ?? 0);
    const totalPayout = res.commissionAmount + seniorityBonus;

    await sql`
      UPDATE monthly_payroll_payouts
      SET
        applied_commission_rule = ${matchedRule ? JSON.stringify(matchedRule) : null}::jsonb,
        commission_amount = ${res.commissionAmount},
        commission_explanation = ${res.explanation},
        standard_work_days_snapshot = ${output.standardWorkDays},
        total_payout_amount = ${totalPayout},
        updated_at = NOW()
      WHERE id = ${p.id}::uuid
    `;
  }

  return { standardWorkDays: output.standardWorkDays, warnings: output.warnings };
}
