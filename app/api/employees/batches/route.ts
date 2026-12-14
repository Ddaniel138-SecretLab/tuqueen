import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeRow, sql } from "@/lib/db";
import { recordEmployeeAuditLog } from "@/lib/employee-audit";
import { Employee, EmployeeImportBatchRecord } from "@/types/hr";

function mapBatchRow(row: Record<string, unknown>): EmployeeImportBatchRecord {
    const rawInsertedIds = Array.isArray(row.inserted_ids) ? row.inserted_ids : [];
    const rawSnapshots = Array.isArray(row.previous_snapshots) ? row.previous_snapshots : [];
    return {
        id: String(row.id),
        fileName: row.file_name ? String(row.file_name) : null,
        insertedCount: Number(row.inserted_count || 0),
        updatedCount: Number(row.updated_count || 0),
        insertedIds: rawInsertedIds.map((id) => String(id)),
        previousSnapshots: rawSnapshots as Employee[],
        createdAt: String(row.created_at),
    };
}

export async function GET() {
    try {
        await ensureEmployeesSchema();
        const rows = await sql`
      SELECT * FROM employee_import_batches
      ORDER BY created_at DESC
      LIMIT 30
    `;
        return NextResponse.json({ batches: rows.map(mapBatchRow) });
    } catch (err) {
        console.error("[GET /api/employees/batches] Failed:", err);
        return NextResponse.json(
            {
                error: "Không thể tải lịch sử các đợt import Excel.",
                debug: err instanceof Error ? err.message : "Unknown batch history error",
            },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        await ensureEmployeesSchema();
        const body = (await req.json()) as { batchId: string };

        if (!body.batchId) {
            return NextResponse.json(
                { error: "Thiếu mã đợt import cần khôi phục.", debug: "Missing batchId" },
                { status: 400 }
            );
        }

        const batchRows = await sql`
      SELECT * FROM employee_import_batches WHERE id = ${body.batchId}::uuid LIMIT 1
    `;
        if (batchRows.length === 0) {
            return NextResponse.json(
                { error: "Không tìm thấy bản sao lưu đợt import này.", debug: "Batch not found" },
                { status: 404 }
            );
        }

        const batch = mapBatchRow(batchRows[0]);
        let restoredUpdatedCount = 0;
        let removedInsertedCount = 0;

        // 1. Restore employees that were overwritten in this batch
        for (const snap of batch.previousSnapshots) {
            const currentRows = await sql`
        SELECT * FROM employees WHERE id = ${snap.id}::uuid LIMIT 1
      `;
            if (currentRows.length === 0) continue;

            const currentEmp = mapEmployeeRow(currentRows[0]);
            const restoredRows = await sql`
        UPDATE employees
        SET
          full_name = ${snap.fullName},
          email = ${snap.email || null},
          phone = ${snap.phone || null},
          branch = ${snap.branch || null},
          department = ${snap.department || null},
          position = ${snap.position},
          level = ${snap.level || null},
          join_date = ${snap.joinDate},
          branch_join_date = ${snap.branchJoinDate || null},
          official_join_date = ${snap.officialJoinDate || null},
          base_salary = ${Math.round(Number(snap.baseSalary || 0))},
          bank_name = ${snap.bankName},
          bank_account_number = ${snap.bankAccountNumber},
          leave_date = ${snap.leaveDate || null},
          rejoin_date = ${snap.rejoinDate || null},
          leave_reason = ${snap.leaveReason || null},
          is_resigned = ${Boolean(snap.isResigned)},
          updated_at = NOW()
        WHERE id = ${snap.id}::uuid
        RETURNING *
      `;

            const restoredEmp = mapEmployeeRow(restoredRows[0]);
            restoredUpdatedCount += 1;

            await recordEmployeeAuditLog({
                employeeId: restoredEmp.id,
                employeeCode: restoredEmp.employeeCode,
                fullName: restoredEmp.fullName,
                action: "RESTORE",
                reason: `Hoàn tác toàn đợt import Excel (${batch.fileName || batch.id.slice(0, 8)})`,
                beforeData: currentEmp,
                afterData: restoredEmp,
            });
        }

        // 2. Remove employees that were newly inserted by mistake in this batch
        if (batch.insertedIds.length > 0) {
            const insertedToRemove = await sql`
        SELECT * FROM employees WHERE id = ANY(${batch.insertedIds}::uuid[])
      `;
            for (const row of insertedToRemove) {
                const emp = mapEmployeeRow(row);
                await recordEmployeeAuditLog({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    fullName: emp.fullName,
                    action: "RESTORE",
                    reason: `Xóa bản ghi thêm nhầm từ đợt import Excel (${batch.fileName || batch.id.slice(0, 8)})`,
                    beforeData: emp,
                    afterData: null,
                });
            }

            const deletedRows = await sql`
        DELETE FROM employees WHERE id = ANY(${batch.insertedIds}::uuid[]) RETURNING id
      `;
            removedInsertedCount = deletedRows.length;
        }

        return NextResponse.json({
            restoredUpdatedCount,
            removedInsertedCount,
        });
    } catch (err) {
        console.error("Batch rollback failed:", err);
        return NextResponse.json(
            {
                error: "Không thể hoàn tác đợt import Excel.",
                debug: err instanceof Error ? err.message : "Unknown batch rollback error",
            },
            { status: 500 }
        );
    }
}