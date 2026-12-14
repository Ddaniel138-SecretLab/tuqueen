import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeRow, sql } from "@/lib/db";
import { recordEmployeeAuditLog } from "@/lib/employee-audit";
import { EmployeeUpsertPayload } from "@/types/hr";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureEmployeesSchema();
    const { id } = await context.params;
    const body = (await req.json()) as EmployeeUpsertPayload & { auditReason?: string };

    const existingRows = await sql`SELECT * FROM employees WHERE id = ${id}::uuid LIMIT 1`;
    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: "Không tìm thấy hồ sơ nhân viên cần cập nhật.", debug: `Employee ${id} not found` },
        { status: 404 }
      );
    }

    const beforeEmployee = mapEmployeeRow(existingRows[0]);
    const isResigned = Boolean(
      body.leaveDate && (!body.rejoinDate || body.leaveDate >= body.rejoinDate)
    );

    const updatedRows = await sql`
      UPDATE employees
      SET
        full_name = ${body.fullName.trim()},
        email = ${body.email || null},
        phone = ${body.phone || null},
        branch = ${body.branch || null},
        department = ${body.department || null},
        position = ${body.position.trim()},
        level = ${body.level || null},
        join_date = ${body.joinDate},
        branch_join_date = ${body.branchJoinDate || null},
        official_join_date = ${body.officialJoinDate || null},
        base_salary = ${Math.round(Number(body.baseSalary || 0))},
        bank_name = ${body.bankName.trim()},
        bank_account_number = ${body.bankAccountNumber.trim()},
        leave_date = ${body.leaveDate || null},
        rejoin_date = ${body.rejoinDate || null},
        leave_reason = ${body.leaveReason || null},
        is_resigned = ${isResigned},
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *
    `;

    const afterEmployee = mapEmployeeRow(updatedRows[0]);
    await recordEmployeeAuditLog({
      employeeId: afterEmployee.id,
      employeeCode: afterEmployee.employeeCode,
      fullName: afterEmployee.fullName,
      action: "UPDATE",
      reason: body.auditReason || "Chỉnh sửa thông tin hồ sơ nhân viên",
      beforeData: beforeEmployee,
      afterData: afterEmployee,
    });

    return NextResponse.json({ employee: afterEmployee });
  } catch (err) {
    console.error("[PUT /api/employees/[id]] Update failed:", err);
    return NextResponse.json(
      {
        error: "Không thể cập nhật hồ sơ nhân viên. Vui lòng thử lại.",
        debug: err instanceof Error ? err.message : "Unknown update error",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureEmployeesSchema();
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      leaveDate?: string;
      leaveReason?: string;
    };

    const existingRows = await sql`SELECT * FROM employees WHERE id = ${id}::uuid LIMIT 1`;
    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: "Không tìm thấy hồ sơ nhân viên.", debug: `Employee ${id} not found` },
        { status: 404 }
      );
    }

    const beforeEmployee = mapEmployeeRow(existingRows[0]);
    const todayIso = new Date().toISOString().slice(0, 10);
    const effectiveLeaveDate = body.leaveDate || beforeEmployee.leaveDate || todayIso;
    const effectiveReason = body.leaveReason?.trim() || beforeEmployee.leaveReason || null;

    const updatedRows = await sql`
      UPDATE employees
      SET
        leave_date = ${effectiveLeaveDate},
        leave_reason = ${effectiveReason},
        is_resigned = TRUE,
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *
    `;

    const afterEmployee = mapEmployeeRow(updatedRows[0]);
    await recordEmployeeAuditLog({
      employeeId: afterEmployee.id,
      employeeCode: afterEmployee.employeeCode,
      fullName: afterEmployee.fullName,
      action: "SOFT_DELETE",
      reason: effectiveReason || "Đánh dấu nghỉ việc",
      beforeData: beforeEmployee,
      afterData: afterEmployee,
    });

    return NextResponse.json({ employee: afterEmployee });
  } catch (err) {
    console.error("[DELETE /api/employees/[id]] Soft delete failed:", err);
    return NextResponse.json(
      {
        error: "Không thể cập nhật trạng thái nghỉ việc.",
        debug: err instanceof Error ? err.message : "Unknown delete error",
      },
      { status: 500 }
    );
  }
}