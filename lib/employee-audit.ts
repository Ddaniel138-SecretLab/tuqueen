import { sql } from "@/lib/db";
import { Employee, EmployeeAuditAction } from "@/types/hr";

const TRACKED_KEYS: Array<keyof Employee> = [
  "fullName",
  "email",
  "phone",
  "branch",
  "department",
  "position",
  "level",
  "joinDate",
  "branchJoinDate",
  "officialJoinDate",
  "baseSalary",
  "bankName",
  "bankAccountNumber",
  "leaveDate",
  "rejoinDate",
  "leaveReason",
  "isResigned",
];

export function computeChangedEmployeeFields(
  before: Employee | null,
  after: Employee | null
): string[] {
  if (!before && after) return ["*CREATED*"];
  if (before && !after) return ["*DELETED*"];
  if (!before || !after) return [];

  return TRACKED_KEYS.filter((key) => {
    const prevVal = before[key] ?? null;
    const nextVal = after[key] ?? null;
    return prevVal !== nextVal;
  }).map(String);
}

interface RecordAuditParams {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  action: EmployeeAuditAction;
  reason?: string | null;
  beforeData: Employee | null;
  afterData: Employee | null;
}

export async function recordEmployeeAuditLog(params: RecordAuditParams): Promise<void> {
  const changedFields = computeChangedEmployeeFields(params.beforeData, params.afterData);
  if (params.action === "UPDATE" && changedFields.length === 0) {
    return;
  }

  await sql`
    INSERT INTO employee_audit_logs (
      employee_id,
      employee_code,
      full_name,
      action,
      reason,
      changed_fields,
      before_data,
      after_data
    ) VALUES (
      ${params.employeeId}::uuid,
      ${params.employeeCode},
      ${params.fullName},
      ${params.action},
      ${params.reason || null},
      ${JSON.stringify(changedFields)}::jsonb,
      ${params.beforeData ? JSON.stringify(params.beforeData) : null}::jsonb,
      ${params.afterData ? JSON.stringify(params.afterData) : null}::jsonb
    )
  `;
}