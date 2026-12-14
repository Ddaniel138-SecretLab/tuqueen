import { NextRequest, NextResponse } from "next/server";
import { ensureEmployeesSchema, mapEmployeeRow, sql } from "@/lib/db";
import { EmployeeStatusFilter, EmployeeUpsertPayload } from "@/types/hr";
import { recordEmployeeAuditLog } from "@/lib/employee-audit";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 100;

async function getConfiguredRulePositions(): Promise<string[]> {
  try {
    const check = await sql`SELECT to_regclass('public.commission_rules') AS table_name`;
    if (!check[0]?.table_name) return [];

    const rows = await sql`
      SELECT DISTINCT TRIM(position) AS position
      FROM commission_rules
      WHERE position IS NOT NULL AND TRIM(position) <> ''
      ORDER BY position ASC
    `;
    return rows.map((r) => String(r.position));
  } catch (err) {
    console.error("[GET /api/employees] Failed to load configured positions:", err);
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    await ensureEmployeesSchema();
    const { searchParams } = req.nextUrl;

    // Used by Excel diff engine to validate against the entire database
    if (searchParams.get("all") === "true") {
      const allRows = await sql`
        SELECT * FROM employees ORDER BY is_resigned ASC, employee_code ASC
      `;
      return NextResponse.json({ employees: allRows.map(mapEmployeeRow) });
    }

    const rawSearch = (searchParams.get("search") ?? "").trim();
    const status = (searchParams.get("status") ?? "active") as EmployeeStatusFilter;
    const branch = (searchParams.get("branch") ?? "all").trim();
    const department = (searchParams.get("department") ?? "all").trim();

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

    const searchPattern = rawSearch ? `%${rawSearch}%` : null;
    const branchFilter = !branch || branch === "all" ? null : branch;
    const departmentFilter = !department || department === "all" ? null : department;

    const [
      countRows,
      employeeRows,
      branchRows,
      departmentRows,
      employeePositionRows,
      configuredRulePositions,
    ] = await Promise.all([
      sql`
        SELECT COUNT(*)::int AS total
        FROM employees
        WHERE
          (${searchPattern}::text IS NULL OR employee_code ILIKE ${searchPattern} OR full_name ILIKE ${searchPattern} OR COALESCE(phone, '') ILIKE ${searchPattern} OR bank_account_number ILIKE ${searchPattern})
          AND (${branchFilter}::text IS NULL OR COALESCE(NULLIF(TRIM(branch), ''), '__UNASSIGNED__') = ${branchFilter})
          AND (${departmentFilter}::text IS NULL OR COALESCE(NULLIF(TRIM(department), ''), '__UNASSIGNED__') = ${departmentFilter})
          AND (
            ${status} = 'all'
            OR (${status} = 'active' AND is_resigned = FALSE)
            OR (${status} = 'resigned' AND is_resigned = TRUE)
          )
      `,
      sql`
        SELECT *
        FROM employees
        WHERE
          (${searchPattern}::text IS NULL OR employee_code ILIKE ${searchPattern} OR full_name ILIKE ${searchPattern} OR COALESCE(phone, '') ILIKE ${searchPattern} OR bank_account_number ILIKE ${searchPattern})
          AND (${branchFilter}::text IS NULL OR COALESCE(NULLIF(TRIM(branch), ''), '__UNASSIGNED__') = ${branchFilter})
          AND (${departmentFilter}::text IS NULL OR COALESCE(NULLIF(TRIM(department), ''), '__UNASSIGNED__') = ${departmentFilter})
          AND (
            ${status} = 'all'
            OR (${status} = 'active' AND is_resigned = FALSE)
            OR (${status} = 'resigned' AND is_resigned = TRUE)
          )
        ORDER BY is_resigned ASC, employee_code ASC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT DISTINCT TRIM(branch) AS branch
        FROM employees
        WHERE branch IS NOT NULL AND TRIM(branch) <> ''
        ORDER BY branch ASC
      `,
      sql`
        SELECT DISTINCT TRIM(department) AS department
        FROM employees
        WHERE
          department IS NOT NULL
          AND TRIM(department) <> ''
          AND (${branchFilter}::text IS NULL OR TRIM(branch) = ${branchFilter})
        ORDER BY department ASC
      `,
      sql`
        SELECT DISTINCT TRIM(position) AS position
        FROM employees
        WHERE position IS NOT NULL AND TRIM(position) <> ''
        ORDER BY position ASC
      `,
      getConfiguredRulePositions(),
    ]);

    const totalItems = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    const employeePositions = employeePositionRows.map((r) => String(r.position));
    const standardPositions = Array.from(
      new Set([...configuredRulePositions, ...employeePositions])
    ).sort((a, b) => a.localeCompare(b, "vi"));

    const configuredLowerSet = new Set(
      configuredRulePositions.map((p) => p.trim().toLowerCase())
    );
    const unconfiguredPositions =
      configuredRulePositions.length > 0
        ? employeePositions.filter((p) => !configuredLowerSet.has(p.trim().toLowerCase()))
        : [];

    return NextResponse.json({
      employees: employeeRows.map(mapEmployeeRow),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
      },
      filterOptions: {
        branches: branchRows.map((r) => String(r.branch)),
        departments: departmentRows.map((r) => String(r.department)),
        standardPositions,
        unconfiguredPositions,
      },
    });
  } catch (err) {
    console.error("[GET /api/employees] Database query failed:", err);
    return NextResponse.json(
      {
        error: "Không thể tải danh sách nhân viên từ cơ sở dữ liệu.",
        debug: err instanceof Error ? err.message : "Unknown database error",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureEmployeesSchema();
    const body = (await req.json()) as EmployeeUpsertPayload;
    const code = (body.employeeCode || "").trim().toUpperCase();

    if (!code || !body.fullName?.trim() || !body.position?.trim() || !body.joinDate) {
      return NextResponse.json(
        {
          error: "Vui lòng nhập đầy đủ Mã nhân viên, Họ tên, Chức vụ và Ngày gia nhập.",
          debug: "Missing required employee fields",
        },
        { status: 400 }
      );
    }

    const existing = await sql`SELECT id FROM employees WHERE employee_code = ${code} LIMIT 1`;
    if (existing.length > 0) {
      return NextResponse.json(
        {
          error: `Mã nhân viên ${code} đã tồn tại trong hệ thống.`,
          debug: `Duplicate employee_code: ${code}`,
        },
        { status: 409 }
      );
    }

    const isResigned = Boolean(
      body.leaveDate && (!body.rejoinDate || body.leaveDate >= body.rejoinDate)
    );

    const inserted = await sql`
      INSERT INTO employees (
        employee_code, full_name, email, phone, branch, department, position, level,
        join_date, branch_join_date, official_join_date, base_salary,
        bank_name, bank_account_number, leave_date, rejoin_date, leave_reason, is_resigned
      ) VALUES (
        ${code}, ${body.fullName.trim()}, ${body.email || null}, ${body.phone || null},
        ${body.branch || null}, ${body.department || null}, ${body.position.trim()}, ${body.level || null},
        ${body.joinDate}, ${body.branchJoinDate || null}, ${body.officialJoinDate || null},
        ${Math.round(Number(body.baseSalary || 0))}, ${body.bankName.trim()},
        ${body.bankAccountNumber.trim()}, ${body.leaveDate || null}, ${body.rejoinDate || null},
        ${body.leaveReason || null}, ${isResigned}
      )
      RETURNING *
    `;

    const createdEmployee = mapEmployeeRow(inserted[0]);
    await recordEmployeeAuditLog({
      employeeId: createdEmployee.id,
      employeeCode: createdEmployee.employeeCode,
      fullName: createdEmployee.fullName,
      action: "CREATE",
      reason: "Tạo mới hồ sơ nhân viên",
      beforeData: null,
      afterData: createdEmployee,
    });
    return NextResponse.json({ employee: createdEmployee }, { status: 201 });

    // return NextResponse.json({ employee: mapEmployeeRow(inserted[0]) }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/employees] Failed to create employee:", err);
    return NextResponse.json(
      {
        error: "Không thể thêm nhân viên mới. Vui lòng thử lại.",
        debug: err instanceof Error ? err.message : "Unknown insert error",
      },
      { status: 500 }
    );
  }
}