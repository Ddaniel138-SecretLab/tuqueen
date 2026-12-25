import { neon } from "@neondatabase/serverless";
import { Employee, EmployeeAuditAction, EmployeeAuditLog } from "@/types/hr";

function cleanEnv(value?: string): string {
  return (value || "").replace(/^["']|["']$/g, "").trim();
}

const connectionString = cleanEnv(process.env.DATABASE_URL);
export const sql = neon(connectionString);

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureEmployeesSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS employees (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          employee_code VARCHAR(50) UNIQUE NOT NULL,
          full_name VARCHAR(255) NOT NULL,
          email VARCHAR(255),
          phone VARCHAR(50),
          branch VARCHAR(255),
          department VARCHAR(255),
          position VARCHAR(255) NOT NULL,
          level VARCHAR(100),
          join_date VARCHAR(10) NOT NULL,
          branch_join_date VARCHAR(10),
          official_join_date VARCHAR(10),
          base_salary BIGINT NOT NULL DEFAULT 0,
          bank_name VARCHAR(100) NOT NULL,
          bank_account_number VARCHAR(50) NOT NULL,
          leave_date VARCHAR(10),
          rejoin_date VARCHAR(10),
          leave_reason TEXT,
          is_resigned BOOLEAN NOT NULL DEFAULT FALSE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS employee_audit_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          employee_id UUID NOT NULL,
          employee_code VARCHAR(50) NOT NULL,
          full_name VARCHAR(255) NOT NULL,
          action VARCHAR(30) NOT NULL,
          reason TEXT,
          changed_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
          before_data JSONB,
          after_data JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_employee_audit_logs_emp_created
        ON employee_audit_logs (employee_id, created_at DESC)
      `;

      await sql`
  CREATE TABLE IF NOT EXISTS employee_import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name VARCHAR(255),
    inserted_count INT NOT NULL DEFAULT 0,
    updated_count INT NOT NULL DEFAULT 0,
    inserted_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    previous_snapshots JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;

      await sql`
  CREATE INDEX IF NOT EXISTS idx_employee_import_batches_created
  ON employee_import_batches (created_at DESC)
`;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
}

export async function ensurePayrollRulesSchema() {
  await sql`
    CREATE TABLE IF NOT EXISTS commission_rules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      position VARCHAR(255) NOT NULL,
      level VARCHAR(100),
      revenue_source VARCHAR(32) NOT NULL DEFAULT 'BRANCH_REVENUE',
      calculation_type VARCHAR(32) NOT NULL DEFAULT 'PERCENT_REVENUE',
      commission_rate NUMERIC(8, 2) NOT NULL DEFAULT 0,
      fixed_amount BIGINT NOT NULL DEFAULT 0,
      min_revenue_threshold BIGINT NOT NULL DEFAULT 0,
      work_days_mode VARCHAR(32) NOT NULL DEFAULT 'PRORATE_STANDARD_CAPPED',
      min_work_days NUMERIC(5, 2) NOT NULL DEFAULT 0,
      note TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE commission_rules ADD COLUMN IF NOT EXISTS revenue_source VARCHAR(32) NOT NULL DEFAULT 'BRANCH_REVENUE'`;
  await sql`ALTER TABLE commission_rules ADD COLUMN IF NOT EXISTS work_days_mode VARCHAR(32) NOT NULL DEFAULT 'PRORATE_STANDARD_CAPPED'`;
  await sql`ALTER TABLE commission_rules ADD COLUMN IF NOT EXISTS min_work_days NUMERIC(5, 2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE commission_rules DROP CONSTRAINT IF EXISTS commission_rules_work_days_mode_check`;
  await sql`
    UPDATE commission_rules
    SET work_days_mode = 'PRORATE_STANDARD_CAPPED'
    WHERE work_days_mode = 'PRORATE_STANDARD'
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS seniority_tiers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      min_months INTEGER NOT NULL DEFAULT 0,
      max_months INTEGER,
      allowance_amount BIGINT NOT NULL DEFAULT 0,
      bonus_percent_base_salary NUMERIC(8, 2) NOT NULL DEFAULT 0,
      note TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS payroll_policy_settings (
      id INTEGER PRIMARY KEY,
      seniority_base_date VARCHAR(32) NOT NULL DEFAULT 'joinDate',
      seniority_counting_mode VARCHAR(32) NOT NULL DEFAULT 'EXACT_DAY',
      seniority_rejoin_policy VARCHAR(32) NOT NULL DEFAULT 'rejoin_reset',
      seniority_resigned_policy VARCHAR(32) NOT NULL DEFAULT 'exclude_resigned',
      commission_cutoff_day INTEGER NOT NULL DEFAULT 31,
      commission_cutoff_month_offset INTEGER NOT NULL DEFAULT 0,
      commission_payout_day INTEGER NOT NULL DEFAULT 5,
      commission_payout_month_offset INTEGER NOT NULL DEFAULT 1,
      seniority_cutoff_day INTEGER NOT NULL DEFAULT 31,
      seniority_cutoff_month_offset INTEGER NOT NULL DEFAULT 0,
      seniority_payout_day INTEGER NOT NULL DEFAULT 5,
      seniority_payout_month_offset INTEGER NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS seniority_counting_mode VARCHAR(32) NOT NULL DEFAULT 'EXACT_DAY'`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS seniority_resigned_policy VARCHAR(32) NOT NULL DEFAULT 'exclude_resigned'`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS commission_cutoff_day INTEGER NOT NULL DEFAULT 31`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS commission_cutoff_month_offset INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS commission_payout_day INTEGER NOT NULL DEFAULT 5`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS commission_payout_month_offset INTEGER NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS seniority_cutoff_day INTEGER NOT NULL DEFAULT 31`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS seniority_cutoff_month_offset INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS seniority_payout_day INTEGER NOT NULL DEFAULT 5`;
  await sql`ALTER TABLE payroll_policy_settings ADD COLUMN IF NOT EXISTS seniority_payout_month_offset INTEGER NOT NULL DEFAULT 1`;

  await sql`
    INSERT INTO payroll_policy_settings (
      id, seniority_base_date, seniority_counting_mode, seniority_rejoin_policy, seniority_resigned_policy,
      commission_cutoff_day, commission_cutoff_month_offset,
      commission_payout_day, commission_payout_month_offset,
      seniority_cutoff_day, seniority_cutoff_month_offset,
      seniority_payout_day, seniority_payout_month_offset
    )
    VALUES (1, 'joinDate', 'EXACT_DAY', 'rejoin_reset', 'exclude_resigned', 31, 0, 5, 1, 31, 0, 5, 1)
    ON CONFLICT (id) DO NOTHING
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS payroll_monthly_snapshots (
      month VARCHAR(7) PRIMARY KEY,
      commission_rules_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
      seniority_tiers_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
      policy_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
      revenues_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
      rounding_mode VARCHAR(32) NOT NULL DEFAULT 'EXACT_UNIT',
      commission_cutoff_date VARCHAR(10),
      commission_payout_date VARCHAR(10),
      seniority_cutoff_date VARCHAR(10),
      seniority_payout_date VARCHAR(10),
      is_locked BOOLEAN NOT NULL DEFAULT FALSE,
      is_skipped BOOLEAN NOT NULL DEFAULT FALSE,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS revenues_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS rounding_mode VARCHAR(32) NOT NULL DEFAULT 'EXACT_UNIT'`;
  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS commission_cutoff_date VARCHAR(10)`;
  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS commission_payout_date VARCHAR(10)`;
  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS seniority_cutoff_date VARCHAR(10)`;
  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS seniority_payout_date VARCHAR(10)`;
  await sql`ALTER TABLE payroll_monthly_snapshots ADD COLUMN IF NOT EXISTS is_skipped BOOLEAN NOT NULL DEFAULT FALSE`;

  await sql`
    CREATE TABLE IF NOT EXISTS monthly_payroll_payouts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      month VARCHAR(7) NOT NULL,
      employee_id UUID NOT NULL,
      employee_code VARCHAR(64) NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      branch VARCHAR(255),
      position VARCHAR(255) NOT NULL,
      base_salary_snapshot BIGINT NOT NULL DEFAULT 0,
      revenue_amount BIGINT NOT NULL DEFAULT 0,
      work_days NUMERIC(5, 2) NOT NULL DEFAULT 0,
      standard_work_days_snapshot NUMERIC(5, 2) NOT NULL DEFAULT 0,
      applied_commission_rule JSONB,
      commission_amount BIGINT NOT NULL DEFAULT 0,
      commission_explanation TEXT,
      seniority_months INTEGER NOT NULL DEFAULT 0,
      applied_seniority_tier JSONB,
      seniority_bonus_amount BIGINT NOT NULL DEFAULT 0,
      total_payout_amount BIGINT NOT NULL DEFAULT 0,
      payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
      paid_at TIMESTAMPTZ,
      commission_payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
      commission_paid_at TIMESTAMPTZ,
      seniority_payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
      seniority_paid_at TIMESTAMPTZ,
      payment_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (month, employee_id)
    )
  `;

  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS branch VARCHAR(255)`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS work_days NUMERIC(5, 2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS standard_work_days_snapshot NUMERIC(5, 2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS commission_explanation TEXT`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS commission_payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING'`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS commission_paid_at TIMESTAMPTZ`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS seniority_payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING'`;
  await sql`ALTER TABLE monthly_payroll_payouts ADD COLUMN IF NOT EXISTS seniority_paid_at TIMESTAMPTZ`;

  await sql`
    UPDATE monthly_payroll_payouts
    SET
      commission_payment_status = 'PAID',
      commission_paid_at = COALESCE(commission_paid_at, paid_at),
      seniority_payment_status = 'PAID',
      seniority_paid_at = COALESCE(seniority_paid_at, paid_at)
    WHERE payment_status = 'PAID'
      AND commission_payment_status = 'PENDING'
      AND seniority_payment_status = 'PENDING'
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_monthly_payroll_payouts_month
    ON monthly_payroll_payouts (month)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS payroll_rule_audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      entity_type VARCHAR(32) NOT NULL,
      entity_id VARCHAR(128) NOT NULL,
      entity_label VARCHAR(255) NOT NULL,
      action VARCHAR(24) NOT NULL,
      before_state JSONB,
      after_state JSONB,
      summary TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS payroll_period_backups (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      month VARCHAR(7) NOT NULL,
      scope VARCHAR(32) NOT NULL,
      label VARCHAR(255) NOT NULL,
      record_count INTEGER NOT NULL DEFAULT 0,
      snapshot_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_payroll_period_backups_month
    ON payroll_period_backups (month, created_at DESC)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS monthly_excel_salaries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      month VARCHAR(7) NOT NULL,
      employee_code VARCHAR(64) NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      bank_name VARCHAR(128) NOT NULL DEFAULT '',
      bank_account_number VARCHAR(64) NOT NULL DEFAULT '',
      salary_amount BIGINT NOT NULL DEFAULT 0,
      payment_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (month, employee_code)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_monthly_excel_salaries_month
    ON monthly_excel_salaries (month, employee_code)
  `;
}

export function mapEmployeeRow(row: Record<string, unknown>): Employee {
  return {
    id: String(row.id),
    employeeCode: String(row.employee_code),
    fullName: String(row.full_name),
    email: row.email ? String(row.email) : null,
    phone: row.phone ? String(row.phone) : null,
    branch: row.branch ? String(row.branch) : null,
    department: row.department ? String(row.department) : null,
    position: String(row.position),
    level: row.level ? String(row.level) : null,
    joinDate: String(row.join_date),
    branchJoinDate: row.branch_join_date ? String(row.branch_join_date) : null,
    officialJoinDate: row.official_join_date
      ? String(row.official_join_date)
      : null,
    baseSalary: Number(row.base_salary || 0),
    bankName: String(row.bank_name),
    bankAccountNumber: String(row.bank_account_number),
    leaveDate: row.leave_date ? String(row.leave_date) : null,
    rejoinDate: row.rejoin_date ? String(row.rejoin_date) : null,
    leaveReason: row.leave_reason ? String(row.leave_reason) : null,
    isResigned: Boolean(row.is_resigned),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapEmployeeAuditRow(
  row: Record<string, unknown>,
): EmployeeAuditLog {
  const rawFields = Array.isArray(row.changed_fields) ? row.changed_fields : [];
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    employeeCode: String(row.employee_code),
    fullName: String(row.full_name),
    action: String(row.action) as EmployeeAuditAction,
    reason: row.reason ? String(row.reason) : null,
    changedFields: rawFields.map((item) => String(item)),
    beforeData: (row.before_data as Employee | null) ?? null,
    afterData: (row.after_data as Employee | null) ?? null,
    createdAt: String(row.created_at),
  };
}
