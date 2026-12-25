import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeRow, sql } from "@/lib/db";
import { computeChangedEmployeeFields } from "@/lib/employee-audit";
import { Employee, EmployeeUpsertPayload } from "@/types/hr";

interface BatchImportRequestBody {
  employees: EmployeeUpsertPayload[];
  fileName?: string;
}

export async function POST(req: NextRequest) {
  try {
    await ensureEmployeesSchema();
    const body = (await req.json()) as BatchImportRequestBody;
    const incomingList = Array.isArray(body.employees) ? body.employees : [];

    if (incomingList.length === 0) {
      return NextResponse.json(
        { error: "Không có dữ liệu nhân viên hợp lệ để import.", debug: "Empty employees array" },
        { status: 400 }
      );
    }

    const normalizedCodes = Array.from(
      new Set(
        incomingList
          .map((item) => (item.employeeCode || "").trim().toUpperCase())
          .filter(Boolean)
      )
    );

    const existingRows =
      normalizedCodes.length > 0
        ? await sql`
            SELECT * FROM employees WHERE employee_code = ANY(${normalizedCodes})
          `
        : [];

    const existingByCode = new Map<string, Employee>();
    for (const row of existingRows) {
      const mapped = mapEmployeeRow(row);
      existingByCode.set(mapped.employeeCode.toUpperCase(), mapped);
    }

    const previousSnapshots: Employee[] = [];
    const insertedIds: string[] = [];
    const seenBatchCodes = new Set<string>();
    let insertedCount = 0;
    let updatedCount = 0;

    type PendingOp =
      | {
          kind: "UPDATE";
          id: string;
          isResigned: boolean;
          prevEmployee: Employee;
          afterEmployee: Employee;
          changedFields: string[];
          reason: string;
        }
      | {
          kind: "INSERT";
          id: string;
          code: string;
          isResigned: boolean;
          afterEmployee: Employee;
          changedFields: string[];
          reason: string;
        };

    const operations: PendingOp[] = [];

    for (const item of incomingList) {
      const code = (item.employeeCode || "").trim().toUpperCase();
      if (!code || !item.fullName?.trim() || !item.position?.trim() || !item.joinDate) {
        continue;
      }
      if (seenBatchCodes.has(code)) {
        continue;
      }
      seenBatchCodes.add(code);

      const prevEmployee = existingByCode.get(code) ?? null;
      const baseSalary = Math.round(Number(item.baseSalary || 0));
      const bankName = (item.bankName || "").trim();
      const bankAccountNumber = (item.bankAccountNumber || "").trim();
      const isResigned = Boolean(
        item.leaveDate && (!item.rejoinDate || item.leaveDate >= item.rejoinDate)
      );

      if (prevEmployee) {
        previousSnapshots.push(prevEmployee);
        const afterEmployee: Employee = {
          id: prevEmployee.id,
          employeeCode: prevEmployee.employeeCode,
          fullName: item.fullName.trim(),
          email: item.email || null,
          phone: item.phone || null,
          branch: item.branch || null,
          department: item.department || null,
          position: item.position.trim(),
          level: item.level || null,
          joinDate: item.joinDate,
          branchJoinDate: item.branchJoinDate || null,
          officialJoinDate: item.officialJoinDate || null,
          baseSalary,
          bankName,
          bankAccountNumber,
          leaveDate: item.leaveDate || null,
          rejoinDate: item.rejoinDate || null,
          leaveReason: item.leaveReason || null,
          isResigned,
        };
        const changedFields = computeChangedEmployeeFields(prevEmployee, afterEmployee);
        updatedCount += 1;
        operations.push({
          kind: "UPDATE",
          id: prevEmployee.id,
          isResigned,
          prevEmployee,
          afterEmployee,
          changedFields,
          reason: body.fileName
            ? `Import file Excel: ${body.fileName}`
            : "Import danh sách nhân viên từ Excel",
        });
      } else {
        const newId = crypto.randomUUID();
        const afterEmployee: Employee = {
          id: newId,
          employeeCode: code,
          fullName: item.fullName.trim(),
          email: item.email || null,
          phone: item.phone || null,
          branch: item.branch || null,
          department: item.department || null,
          position: item.position.trim(),
          level: item.level || null,
          joinDate: item.joinDate,
          branchJoinDate: item.branchJoinDate || null,
          officialJoinDate: item.officialJoinDate || null,
          baseSalary,
          bankName,
          bankAccountNumber,
          leaveDate: item.leaveDate || null,
          rejoinDate: item.rejoinDate || null,
          leaveReason: item.leaveReason || null,
          isResigned,
        };
        const changedFields = computeChangedEmployeeFields(null, afterEmployee);
        insertedCount += 1;
        insertedIds.push(newId);
        operations.push({
          kind: "INSERT",
          id: newId,
          code,
          isResigned,
          afterEmployee,
          changedFields,
          reason: body.fileName
            ? `Thêm mới từ file Excel: ${body.fileName}`
            : "Thêm mới nhân viên từ Excel",
        });
      }
    }

    if (operations.length === 0) {
      return NextResponse.json(
        { error: "Không có dữ liệu nhân viên hợp lệ để import.", debug: "No valid operations" },
        { status: 400 }
      );
    }

    const batchId = crypto.randomUUID();

    await sql.transaction((txn) => {
      const queries = operations.flatMap((op) => {
        if (op.kind === "UPDATE") {
          return [
            txn`
              UPDATE employees
              SET
                full_name = ${op.afterEmployee.fullName},
                email = ${op.afterEmployee.email},
                phone = ${op.afterEmployee.phone},
                branch = ${op.afterEmployee.branch},
                department = ${op.afterEmployee.department},
                position = ${op.afterEmployee.position},
                level = ${op.afterEmployee.level},
                join_date = ${op.afterEmployee.joinDate},
                branch_join_date = ${op.afterEmployee.branchJoinDate},
                official_join_date = ${op.afterEmployee.officialJoinDate},
                base_salary = ${op.afterEmployee.baseSalary},
                bank_name = ${op.afterEmployee.bankName},
                bank_account_number = ${op.afterEmployee.bankAccountNumber},
                leave_date = ${op.afterEmployee.leaveDate},
                rejoin_date = ${op.afterEmployee.rejoinDate},
                leave_reason = ${op.afterEmployee.leaveReason},
                is_resigned = ${op.isResigned},
                updated_at = NOW()
              WHERE id = ${op.id}::uuid
            `,
            txn`
              INSERT INTO employee_audit_logs (
                employee_id, employee_code, full_name, action, reason,
                changed_fields, before_data, after_data
              ) VALUES (
                ${op.afterEmployee.id}::uuid,
                ${op.afterEmployee.employeeCode},
                ${op.afterEmployee.fullName},
                'BATCH_IMPORT',
                ${op.reason},
                ${JSON.stringify(op.changedFields)}::jsonb,
                ${JSON.stringify(op.prevEmployee)}::jsonb,
                ${JSON.stringify(op.afterEmployee)}::jsonb
              )
            `,
          ];
        }

        return [
          txn`
            INSERT INTO employees (
              id, employee_code, full_name, email, phone, branch, department, position, level,
              join_date, branch_join_date, official_join_date, base_salary,
              bank_name, bank_account_number, leave_date, rejoin_date, leave_reason, is_resigned
            ) VALUES (
              ${op.id}::uuid,
              ${op.code},
              ${op.afterEmployee.fullName},
              ${op.afterEmployee.email},
              ${op.afterEmployee.phone},
              ${op.afterEmployee.branch},
              ${op.afterEmployee.department},
              ${op.afterEmployee.position},
              ${op.afterEmployee.level},
              ${op.afterEmployee.joinDate},
              ${op.afterEmployee.branchJoinDate},
              ${op.afterEmployee.officialJoinDate},
              ${op.afterEmployee.baseSalary},
              ${op.afterEmployee.bankName},
              ${op.afterEmployee.bankAccountNumber},
              ${op.afterEmployee.leaveDate},
              ${op.afterEmployee.rejoinDate},
              ${op.afterEmployee.leaveReason},
              ${op.isResigned}
            )
          `,
          txn`
            INSERT INTO employee_audit_logs (
              employee_id, employee_code, full_name, action, reason,
              changed_fields, before_data, after_data
            ) VALUES (
              ${op.afterEmployee.id}::uuid,
              ${op.afterEmployee.employeeCode},
              ${op.afterEmployee.fullName},
              'BATCH_IMPORT',
              ${op.reason},
              ${JSON.stringify(op.changedFields)}::jsonb,
              NULL,
              ${JSON.stringify(op.afterEmployee)}::jsonb
            )
          `,
        ];
      });

      queries.push(txn`
        INSERT INTO employee_import_batches (
          id,
          file_name,
          inserted_count,
          updated_count,
          inserted_ids,
          previous_snapshots
        ) VALUES (
          ${batchId}::uuid,
          ${body.fileName || null},
          ${insertedCount},
          ${updatedCount},
          ${JSON.stringify(insertedIds)}::jsonb,
          ${JSON.stringify(previousSnapshots)}::jsonb
        )
      `);

      return queries;
    });

    return NextResponse.json({
      batchId,
      insertedCount,
      updatedCount,
    });
  } catch (err) {
    console.error("Batch import failed:", err);
    return NextResponse.json(
      {
        error: "Không thể import danh sách nhân viên. Vui lòng thử lại.",
        debug: err instanceof Error ? err.message : "Unknown batch import error",
      },
      { status: 500 }
    );
  }
}