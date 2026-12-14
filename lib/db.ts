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
