import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeRow, sql } from "@/lib/db";
import { computeChangedEmployeeFields } from "@/lib/employee-audit";
import { Employee, EmployeeImportBatchRecord } from "@/types/hr";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
        const body = (await req.json()) as { batchId?: string };

        if (!body.batchId || !UUID_REGEX.test(body.batchId)) {
            return NextResponse.json(
                { error: "Mã đợt import cần khôi phục không hợp lệ." },
                { status: 400 }
            );
        }

        const batchRows = await sql`
      SELECT * FROM employee_import_batches WHERE id = ${body.batchId}::uuid LIMIT 1
    `;
        if (batchRows.length === 0) {
            return NextResponse.json(
                { error: "Không tìm thấy bản sao lưu đợt import này." },
                { status: 404 }
            );
        }

        const batch = mapBatchRow(batchRows[0]);
        const validInsertedIds = batch.insertedIds.filter((id) => UUID_REGEX.test(id));

        if (validInsertedIds.length > 0) {
            const checkLocked = await sql`SELECT to_regclass('public.monthly_payroll_payouts') AS tbl`;
            if (checkLocked[0]?.tbl) {
                const lockedRefs = await sql`
          SELECT DISTINCT p.month
          FROM monthly_payroll_payouts p
          JOIN payroll_monthly_snapshots s ON s.month = p.month
          WHERE p.employee_id = ANY(${validInsertedIds}::uuid[])
            AND s.is_locked = TRUE
          LIMIT 5
        `;
                if (lockedRefs.length > 0) {
                    const monthsList = lockedRefs.map((r) => String(r.month)).join(", ");
                    return NextResponse.json(
                        {
                            error: `Không thể xóa nhân viên thêm mới trong đợt import này vì đã phát sinh bảng kê đã khóa sổ (${monthsList}).`,
                        },
                        { status: 409 }
                    );
                }
            }
        }

        const snapshotIds = batch.previousSnapshots
            .map((s) => s.id)
            .filter((id) => UUID_REGEX.test(id));

        const currentUpdatedRows =
            snapshotIds.length > 0
                ? await sql`SELECT * FROM employees WHERE id = ANY(${snapshotIds}::uuid[])`
                : [];
        const currentById = new Map<string, Employee>();
        for (const r of currentUpdatedRows) {
            const emp = mapEmployeeRow(r);
            currentById.set(emp.id, emp);
        }

        const insertedToRemoveRows =
            validInsertedIds.length > 0
                ? await sql`SELECT * FROM employees WHERE id = ANY(${validInsertedIds}::uuid[])`
                : [];
        const insertedToRemove = insertedToRemoveRows.map(mapEmployeeRow);

        let restoredUpdatedCount = 0;
        const removedInsertedCount = insertedToRemove.length;

        const batchLabel = batch.fileName || batch.id.slice(0, 8);

        await sql.transaction((txn) => {
            const queries = [];

            // 1. Restore employees that were overwritten in this batch
            for (const snap of batch.previousSnapshots) {
                const currentEmp = currentById.get(snap.id);
                if (!currentEmp) continue;

                restoredUpdatedCount += 1;
                const changedFields = computeChangedEmployeeFields(currentEmp, snap);

                queries.push(txn`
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
        `);

                queries.push(txn`
          INSERT INTO employee_audit_logs (
            employee_id, employee_code, full_name, action, reason,
            changed_fields, before_data, after_data
          ) VALUES (
            ${snap.id}::uuid,
            ${snap.employeeCode},
            ${snap.fullName},
            'RESTORE',
            ${`Hoàn tác toàn đợt import Excel (${batchLabel})`},
            ${JSON.stringify(changedFields)}::jsonb,
            ${JSON.stringify(currentEmp)}::jsonb,
            ${JSON.stringify(snap)}::jsonb
          )
        `);
            }

            // 2. Clean up draft payroll rows & remove employees newly inserted by mistake
            if (insertedToRemove.length > 0) {
                const removeIds = insertedToRemove.map((e) => e.id);
                for (const emp of insertedToRemove) {
                    const changedFields = computeChangedEmployeeFields(emp, null);
                    queries.push(txn`
            INSERT INTO employee_audit_logs (
              employee_id, employee_code, full_name, action, reason,
              changed_fields, before_data, after_data
            ) VALUES (
              ${emp.id}::uuid,
              ${emp.employeeCode},
              ${emp.fullName},
              'RESTORE',
              ${`Xóa bản ghi thêm nhầm từ đợt import Excel (${batchLabel})`},
              ${JSON.stringify(changedFields)}::jsonb,
              ${JSON.stringify(emp)}::jsonb,
              NULL
            )
          `);
                }

                queries.push(txn`
          DELETE FROM monthly_payroll_payouts WHERE employee_id = ANY(${removeIds}::uuid[])
        `);
                queries.push(txn`
          DELETE FROM employees WHERE id = ANY(${removeIds}::uuid[])
        `);
            }

            return queries;
        });

        return NextResponse.json({
            restoredUpdatedCount,
            removedInsertedCount,
        });
    } catch (err) {
        console.error("Batch rollback failed:", err);
        return NextResponse.json(
            {
                error: "Không thể hoàn tác đợt import Excel.",
            },
            { status: 500 }
        );
    }
}