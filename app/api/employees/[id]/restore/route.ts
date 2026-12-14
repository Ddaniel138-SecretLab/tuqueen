import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeAuditRow, mapEmployeeRow, sql } from "@/lib/db";
import { recordEmployeeAuditLog } from "@/lib/employee-audit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureEmployeesSchema();
    const { id } = await context.params;
    const body = (await req.json()) as {
      auditLogId: string;
      targetState?: "before" | "after";
    };

    if (!body.auditLogId) {
      return NextResponse.json(
        { error: "Thiếu mã bản sao lưu cần khôi phục.", debug: "Missing auditLogId" },
        { status: 400 }
      );
    }

    const logRows = await sql`
      SELECT * FROM employee_audit_logs
      WHERE id = ${body.auditLogId}::uuid AND employee_id = ${id}::uuid
      LIMIT 1
    `;
    if (logRows.length === 0) {
      return NextResponse.json(
        { error: "Không tìm thấy bản sao lưu tương ứng.", debug: "Audit log not found" },
        { status: 404 }
      );
    }

    const auditLog = mapEmployeeAuditRow(logRows[0]);
    const snapshot =
      body.targetState === "after" ? auditLog.afterData : auditLog.beforeData;

    if (!snapshot) {
      return NextResponse.json(
        {
          error: "Bản ghi này không có dữ liệu trạng thái trước đó để hoàn tác.",
          debug: "Target snapshot is null",
        },
        { status: 400 }
      );
    }

    const currentRows = await sql`SELECT * FROM employees WHERE id = ${id}::uuid LIMIT 1`;
    if (currentRows.length === 0) {
      return NextResponse.json(
        { error: "Không tìm thấy hồ sơ nhân viên hiện tại.", debug: "Employee not found" },
        { status: 404 }
      );
    }
    const currentEmployee = mapEmployeeRow(currentRows[0]);

    const restoredRows = await sql`
      UPDATE employees
      SET
        full_name = ${snapshot.fullName},
        email = ${snapshot.email || null},
        phone = ${snapshot.phone || null},
        branch = ${snapshot.branch || null},
        department = ${snapshot.department || null},
        position = ${snapshot.position},
        level = ${snapshot.level || null},
        join_date = ${snapshot.joinDate},
        branch_join_date = ${snapshot.branchJoinDate || null},
        official_join_date = ${snapshot.officialJoinDate || null},
        base_salary = ${Math.round(Number(snapshot.baseSalary || 0))},
        bank_name = ${snapshot.bankName},
        bank_account_number = ${snapshot.bankAccountNumber},
        leave_date = ${snapshot.leaveDate || null},
        rejoin_date = ${snapshot.rejoinDate || null},
        leave_reason = ${snapshot.leaveReason || null},
        is_resigned = ${Boolean(snapshot.isResigned)},
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *
    `;

    const restoredEmployee = mapEmployeeRow(restoredRows[0]);
    await recordEmployeeAuditLog({
      employeeId: restoredEmployee.id,
      employeeCode: restoredEmployee.employeeCode,
      fullName: restoredEmployee.fullName,
      action: "RESTORE",
      reason: `Khôi phục dữ liệu từ bản sao lưu lúc ${new Date(auditLog.createdAt).toLocaleString("vi-VN")}`,
      beforeData: currentEmployee,
      afterData: restoredEmployee,
    });

    return NextResponse.json({ employee: restoredEmployee });
  } catch (err) {
    console.error("[POST /api/employees/[id]/restore] Restore failed:", err);
    return NextResponse.json(
      {
        error: "Không thể khôi phục dữ liệu từ bản sao lưu.",
        debug: err instanceof Error ? err.message : "Unknown restore error",
      },
      { status: 500 }
    );
  }
}