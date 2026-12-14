import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeRow, sql } from "@/lib/db";
import { recordEmployeeAuditLog } from "@/lib/employee-audit";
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
    let insertedCount = 0;
    let updatedCount = 0;

    for (const item of incomingList) {
      const code = (item.employeeCode || "").trim().toUpperCase();
      if (!code || !item.fullName?.trim() || !item.position?.trim() || !item.joinDate) {
        continue;
      }

      const prevEmployee = existingByCode.get(code) ?? null;
      if (prevEmployee) {
        previousSnapshots.push(prevEmployee);
      }

      const isResigned = Boolean(
        item.leaveDate && (!item.rejoinDate || item.leaveDate >= item.rejoinDate)
      );

      if (prevEmployee) {
        const updatedRows = await sql`
          UPDATE employees
          SET
            full_name = ${item.fullName.trim()},
            email = ${item.email || null},
            phone = ${item.phone || null},
            branch = ${item.branch || null},
            department = ${item.department || null},
            position = ${item.position.trim()},
            level = ${item.level || null},
            join_date = ${item.joinDate},
            branch_join_date = ${item.branchJoinDate || null},
            official_join_date = ${item.officialJoinDate || null},
            base_salary = ${Math.round(Number(item.baseSalary || 0))},
            bank_name = ${item.bankName.trim()},
            bank_account_number = ${item.bankAccountNumber.trim()},
            leave_date = ${item.leaveDate || null},
            rejoin_date = ${item.rejoinDate || null},
            leave_reason = ${item.leaveReason || null},
            is_resigned = ${isResigned},
            updated_at = NOW()
          WHERE id = ${prevEmployee.id}::uuid
          RETURNING *
        `;
        const afterEmployee = mapEmployeeRow(updatedRows[0]);
        updatedCount += 1;

        await recordEmployeeAuditLog({
          employeeId: afterEmployee.id,
          employeeCode: afterEmployee.employeeCode,
          fullName: afterEmployee.fullName,
          action: "BATCH_IMPORT",
          reason: body.fileName
            ? `Import file Excel: ${body.fileName}`
            : "Import danh sách nhân viên từ Excel",
          beforeData: prevEmployee,
          afterData: afterEmployee,
        });
      } else {
        const insertedRows = await sql`
          INSERT INTO employees (
            employee_code, full_name, email, phone, branch, department, position, level,
            join_date, branch_join_date, official_join_date, base_salary,
            bank_name, bank_account_number, leave_date, rejoin_date, leave_reason, is_resigned
          ) VALUES (
            ${code}, ${item.fullName.trim()}, ${item.email || null}, ${item.phone || null},
            ${item.branch || null}, ${item.department || null}, ${item.position.trim()}, ${item.level || null},
            ${item.joinDate}, ${item.branchJoinDate || null}, ${item.officialJoinDate || null},
            ${Math.round(Number(item.baseSalary || 0))}, ${item.bankName.trim()},
            ${item.bankAccountNumber.trim()}, ${item.leaveDate || null}, ${item.rejoinDate || null},
            ${item.leaveReason || null}, ${isResigned}
          )
          RETURNING *
        `;
        const createdEmployee = mapEmployeeRow(insertedRows[0]);
        insertedCount += 1;
        insertedIds.push(createdEmployee.id);

        await recordEmployeeAuditLog({
          employeeId: createdEmployee.id,
          employeeCode: createdEmployee.employeeCode,
          fullName: createdEmployee.fullName,
          action: "BATCH_IMPORT",
          reason: body.fileName
            ? `Thêm mới từ file Excel: ${body.fileName}`
            : "Thêm mới nhân viên từ Excel",
          beforeData: null,
          afterData: createdEmployee,
        });
      }
    }

    const batchRows = await sql`
      INSERT INTO employee_import_batches (
        file_name,
        inserted_count,
        updated_count,
        inserted_ids,
        previous_snapshots
      ) VALUES (
        ${body.fileName || null},
        ${insertedCount},
        ${updatedCount},
        ${JSON.stringify(insertedIds)}::jsonb,
        ${JSON.stringify(previousSnapshots)}::jsonb
      )
      RETURNING *
    `;

    return NextResponse.json({
      batchId: String(batchRows[0].id),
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