import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeAuditRow, sql } from "@/lib/db";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function normalizeTimeParam(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureEmployeesSchema();
    const { id } = await context.params;
    const { searchParams } = req.nextUrl;

    const rawSearch = (searchParams.get("search") ?? "").trim();
    const rawDate = (searchParams.get("date") ?? "").trim();
    const action = (searchParams.get("action") ?? "all").trim();
    const timeFrom = normalizeTimeParam(searchParams.get("timeFrom"));
    const timeTo = normalizeTimeParam(searchParams.get("timeTo"));

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? String(DEFAULT_PAGE), 10) || DEFAULT_PAGE
    );
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT
      )
    );
    const offset = (page - 1) * limit;

    const employeeUuidFilter = id === "all" ? null : id;
    const searchPattern = rawSearch ? `%${rawSearch}%` : null;
    const dateFilter = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
    const actionFilter = !action || action === "all" ? null : action;

    // Convert TIMESTAMPTZ to Asia/Ho_Chi_Minh local date/time so date & hour filters match user's clock
    const [countRows, logRows] = await Promise.all([
      sql`
        SELECT COUNT(*)::int AS total
        FROM employee_audit_logs
        WHERE
          (${employeeUuidFilter}::uuid IS NULL OR employee_id = ${employeeUuidFilter}::uuid)
          AND (${searchPattern}::text IS NULL OR employee_code ILIKE ${searchPattern} OR full_name ILIKE ${searchPattern})
          AND (${actionFilter}::text IS NULL OR action = ${actionFilter})
          AND (${dateFilter}::text IS NULL OR TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') = ${dateFilter})
          AND (${timeFrom}::time IS NULL OR (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time >= ${timeFrom}::time)
          AND (${timeTo}::time IS NULL OR (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time <= ${timeTo}::time)
      `,
      sql`
        SELECT *
        FROM employee_audit_logs
        WHERE
          (${employeeUuidFilter}::uuid IS NULL OR employee_id = ${employeeUuidFilter}::uuid)
          AND (${searchPattern}::text IS NULL OR employee_code ILIKE ${searchPattern} OR full_name ILIKE ${searchPattern})
          AND (${actionFilter}::text IS NULL OR action = ${actionFilter})
          AND (${dateFilter}::text IS NULL OR TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') = ${dateFilter})
          AND (${timeFrom}::time IS NULL OR (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time >= ${timeFrom}::time)
          AND (${timeTo}::time IS NULL OR (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time <= ${timeTo}::time)
        ORDER BY created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
    ]);

    const totalItems = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    return NextResponse.json({
      logs: logRows.map(mapEmployeeAuditRow),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
      },
    });
  } catch (err) {
    console.error("[GET /api/employees/[id]/history] Failed:", err);
    return NextResponse.json(
      {
        error: "Không thể tải lịch sử sao lưu thay đổi.",
        debug: err instanceof Error ? err.message : "Unknown history query error",
      },
      { status: 500 }
    );
  }
}