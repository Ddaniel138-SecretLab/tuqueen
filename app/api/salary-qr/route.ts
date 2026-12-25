import { NextRequest, NextResponse } from "next/server";
import { ensurePayrollRulesSchema, sql } from "@/lib/db";
import {
  getCurrentYearMonth,
  isValidYearMonth,
  parseYearMonth,
} from "@/app/helpers/payroll-rules";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ExcelSalaryRecord {
  id: string;
  month: string;
  employeeCode: string;
  employeeName: string;
  bankName: string;
  bankAccountNumber: string;
  salaryAmount: number;
  paymentStatus: "PENDING" | "PAID";
  note: string | null;
  updatedAt?: string;
}

function shiftMonth(yearMonth: string, delta: number): string {
  const parsed = parseYearMonth(yearMonth);
  if (!parsed) return yearMonth;
  const total = parsed.year * 12 + (parsed.month - 1) + delta;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

function mapSalaryRow(row: Record<string, unknown>): ExcelSalaryRecord {
  return {
    id: String(row.id),
    month: String(row.month),
    employeeCode: String(row.employee_code),
    employeeName: String(row.employee_name),
    bankName: String(row.bank_name ?? ""),
    bankAccountNumber: String(row.bank_account_number ?? ""),
    salaryAmount: Number(row.salary_amount ?? 0),
    paymentStatus: row.payment_status === "PAID" ? "PAID" : "PENDING",
    note: row.note ? String(row.note) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function GET(req: NextRequest) {
  try {
    await ensurePayrollRulesSchema();
    const { searchParams } = new URL(req.url);
    const currentYm = getCurrentYearMonth();
    const month = (searchParams.get("month") || currentYm).trim();
    if (!isValidYearMonth(month)) {
      return NextResponse.json(
        { error: "Định dạng tháng không hợp lệ (cần YYYY-MM)." },
        { status: 400 }
      );
    }

    const [monthRows, recordRows, empCodeRows] = await Promise.all([
      sql`SELECT DISTINCT month FROM monthly_excel_salaries ORDER BY month DESC`,
      sql`
        SELECT * FROM monthly_excel_salaries
        WHERE month = ${month}
        ORDER BY employee_code ASC
      `,
      sql`SELECT employee_code FROM employees`,
    ]);

    const monthSet = new Set<string>([month, currentYm]);
    for (let offset = -12; offset <= 1; offset += 1) {
      monthSet.add(shiftMonth(currentYm, offset));
    }
    for (const r of monthRows) {
      if (r.month) monthSet.add(String(r.month));
    }

    return NextResponse.json({
      month,
      availableMonths: Array.from(monthSet).sort((a, b) => b.localeCompare(a)),
      records: recordRows.map(mapSalaryRow),
      knownEmployeeCodes: empCodeRows.map((e) => String(e.employee_code ?? "").trim().toLowerCase()),
    });
  } catch (err) {
    console.error("[GET /api/salary-qr] Failed:", err);
    return NextResponse.json({ error: "Không thể tải danh sách lương Excel." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensurePayrollRulesSchema();
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");
    const month = String(body.month || getCurrentYearMonth()).trim();
    if (!isValidYearMonth(month)) {
      return NextResponse.json(
        { error: "Định dạng tháng không hợp lệ (cần YYYY-MM)." },
        { status: 400 }
      );
    }

    if (action === "IMPORT_EXCEL") {
      const rawRows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
      const mode = body.mode === "SKIP_DUPLICATES" ? "SKIP_DUPLICATES" : "OVERWRITE_DUPLICATES";
      if (rawRows.length === 0) {
        return NextResponse.json({ error: "Không có dữ liệu hợp lệ để import." }, { status: 400 });
      }

      const empRows = await sql`
        SELECT employee_code, full_name, bank_name, bank_account_number
        FROM employees
      `;
      const empByCode = new Map<string, Record<string, unknown>>();
      for (const e of empRows) {
        empByCode.set(String(e.employee_code ?? "").trim().toLowerCase(), e);
      }

      let savedCount = 0;
      for (const item of rawRows) {
        const code = String(item.employeeCode ?? "").trim();
        if (!code) continue;

        const emp = empByCode.get(code.toLowerCase());
        const name =
          String(item.employeeName ?? "").trim() ||
          (emp ? String(emp.full_name ?? "") : "") ||
          code;
        const bankName = emp ? String(emp.bank_name ?? "") : String(item.bankName ?? "");
        const bankAccountNumber = emp
          ? String(emp.bank_account_number ?? "")
          : String(item.bankAccountNumber ?? "");
        const salaryAmount = Math.max(0, Math.round(Number(item.salaryAmount ?? 0)));
        const note = item.note ? String(item.note).trim() : null;

        if (mode === "SKIP_DUPLICATES") {
          const inserted = await sql`
            INSERT INTO monthly_excel_salaries (
              month, employee_code, employee_name, bank_name, bank_account_number, salary_amount, note
            ) VALUES (
              ${month},
              ${code},
              ${name},
              ${bankName},
              ${bankAccountNumber},
              ${salaryAmount},
              ${note}
            )
            ON CONFLICT (month, employee_code) DO NOTHING
            RETURNING id
          `;
          if (inserted.length > 0) savedCount += 1;
        } else {
          await sql`
            INSERT INTO monthly_excel_salaries (
              month, employee_code, employee_name, bank_name, bank_account_number, salary_amount, note
            ) VALUES (
              ${month},
              ${code},
              ${name},
              ${bankName},
              ${bankAccountNumber},
              ${salaryAmount},
              ${note}
            )
            ON CONFLICT (month, employee_code)
            DO UPDATE SET
              employee_name = EXCLUDED.employee_name,
              bank_name = CASE WHEN EXCLUDED.bank_name <> '' THEN EXCLUDED.bank_name ELSE monthly_excel_salaries.bank_name END,
              bank_account_number = CASE WHEN EXCLUDED.bank_account_number <> '' THEN EXCLUDED.bank_account_number ELSE monthly_excel_salaries.bank_account_number END,
              salary_amount = EXCLUDED.salary_amount,
              note = COALESCE(EXCLUDED.note, monthly_excel_salaries.note),
              updated_at = NOW()
          `;
          savedCount += 1;
        }
      }

      return NextResponse.json({ savedCount });
    }

    if (action === "UPSERT_ROW") {
      const id = body.id ? String(body.id) : null;
      const code = String(body.employeeCode ?? "").trim();
      if (!code) {
        return NextResponse.json({ error: "Vui lòng nhập Mã nhân viên." }, { status: 400 });
      }
      const salaryAmount = Math.max(0, Math.round(Number(body.salaryAmount ?? 0)));
      const note = body.note ? String(body.note).trim() : null;

      let name = String(body.employeeName ?? "").trim();
      let bankName = String(body.bankName ?? "").trim();
      let bankAccountNumber = String(body.bankAccountNumber ?? "").trim();

      if (!name || !bankAccountNumber) {
        const empRows = await sql`
          SELECT full_name, bank_name, bank_account_number
          FROM employees
          WHERE LOWER(employee_code) = LOWER(${code})
          LIMIT 1
        `;
        if (empRows[0]) {
          name = name || String(empRows[0].full_name ?? "");
          bankName = bankName || String(empRows[0].bank_name ?? "");
          bankAccountNumber = bankAccountNumber || String(empRows[0].bank_account_number ?? "");
        }
      }

      if (id) {
        await sql`
          UPDATE monthly_excel_salaries
          SET
            employee_code = ${code},
            employee_name = ${name || code},
            bank_name = ${bankName},
            bank_account_number = ${bankAccountNumber},
            salary_amount = ${salaryAmount},
            note = ${note},
            updated_at = NOW()
          WHERE id = ${id}::uuid
        `;
      } else {
        await sql`
          INSERT INTO monthly_excel_salaries (
            month, employee_code, employee_name, bank_name, bank_account_number, salary_amount, note
          ) VALUES (
            ${month}, ${code}, ${name || code}, ${bankName}, ${bankAccountNumber}, ${salaryAmount}, ${note}
          )
          ON CONFLICT (month, employee_code)
          DO UPDATE SET
            employee_name = EXCLUDED.employee_name,
            bank_name = EXCLUDED.bank_name,
            bank_account_number = EXCLUDED.bank_account_number,
            salary_amount = EXCLUDED.salary_amount,
            note = EXCLUDED.note,
            updated_at = NOW()
        `;
      }

      return NextResponse.json({ success: true });
    }

    if (action === "TOGGLE_PAID") {
      const id = String(body.id ?? "");
      if (!UUID_REGEX.test(id)) {
        return NextResponse.json({ error: "Mã bản ghi không hợp lệ." }, { status: 400 });
      }
      const nextStatus = body.markPaid ? "PAID" : "PENDING";
      await sql`
        UPDATE monthly_excel_salaries
        SET payment_status = ${nextStatus}, updated_at = NOW()
        WHERE id = ${id}::uuid AND month = ${month}
      `;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/salary-qr] Failed:", err);
    return NextResponse.json({ error: "Lỗi xử lý dữ liệu lương Excel." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensurePayrollRulesSchema();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const month = searchParams.get("month");

    if (id) {
      if (!UUID_REGEX.test(id)) {
        return NextResponse.json({ error: "Mã bản ghi không hợp lệ." }, { status: 400 });
      }
      await sql`DELETE FROM monthly_excel_salaries WHERE id = ${id}::uuid`;
      return NextResponse.json({ success: true });
    }

    if (month) {
      if (!isValidYearMonth(month)) {
        return NextResponse.json({ error: "Định dạng tháng không hợp lệ." }, { status: 400 });
      }
      await sql`DELETE FROM monthly_excel_salaries WHERE month = ${month}`;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Thiếu id hoặc month để xóa." }, { status: 400 });
  } catch (err) {
    console.error("[DELETE /api/salary-qr] Failed:", err);
    return NextResponse.json({ error: "Không thể xóa dữ liệu." }, { status: 500 });
  }
}
