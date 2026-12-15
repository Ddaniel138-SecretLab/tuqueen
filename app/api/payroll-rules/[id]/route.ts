import { NextRequest, NextResponse } from "next/server";
import { ensurePayrollRulesSchema, sql } from "@/lib/db";
import { findOverlappingSeniorityTier } from "@/app/helpers/payroll-rules";
import {
    CommissionRuleUpsertPayload,
    SeniorityTier,
    SeniorityTierUpsertPayload,
} from "@/types/hr";

function mapSeniorityTierRow(row: Record<string, unknown>): SeniorityTier {
    return {
        id: String(row.id),
        name: String(row.name),
        minMonths: Number(row.min_months || 0),
        maxMonths:
            row.max_months === null || row.max_months === undefined
                ? null
                : Number(row.max_months),
        bonusPercentBaseSalary: Number(row.bonus_percent_base_salary || 0),
        note: row.note ? String(row.note) : null,
    };
}

export async function PUT(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        await ensurePayrollRulesSchema();
        const { id } = await context.params;
        const body = (await req.json()) as
            | { target: "commission"; payload: CommissionRuleUpsertPayload }
            | { target: "seniority"; payload: SeniorityTierUpsertPayload };

        if (body.target === "commission") {
            const p = body.payload;
            const position = (p.position || "").trim();

            if (!position) {
                return NextResponse.json(
                    { error: "Thiếu thông tin chức vụ.", debug: "Missing position" },
                    { status: 400 }
                );
            }

            const duplicate = await sql`
        SELECT id FROM commission_rules
        WHERE id <> ${id}::uuid
          AND LOWER(TRIM(position)) = LOWER(${position})
        LIMIT 1
      `;
            if (duplicate.length > 0) {
                return NextResponse.json(
                    {
                        error: `Chức vụ "${position}" đã có khung hoa hồng khác.`,
                        debug: "Duplicate commission rule",
                    },
                    { status: 409 }
                );
            }

            await sql`
        UPDATE commission_rules
        SET
          position = ${position},
          level = NULL,
          calculation_type = ${p.calculationType === "FIXED_AMOUNT" ? "FIXED_AMOUNT" : "PERCENT_REVENUE"},
          commission_rate = ${Math.max(0, Number(p.commissionRate || 0))},
          fixed_amount = ${Math.max(0, Math.round(Number(p.fixedAmount || 0)))},
          min_revenue_threshold = ${Math.max(0, Math.round(Number(p.minRevenueThreshold || 0)))},
          note = ${p.note?.trim() || null},
          is_active = ${p.isActive !== false},
          updated_at = NOW()
        WHERE id = ${id}::uuid
      `;
            return NextResponse.json({ success: true });
        }

        if (body.target === "seniority") {
            const p = body.payload;
            const name = (p.name || "").trim();
            const minMonths = Math.max(0, Math.floor(Number(p.minMonths || 0)));
            const maxMonths =
                p.maxMonths === null || p.maxMonths === undefined
                    ? null
                    : Math.floor(Number(p.maxMonths));

            if (!name) {
                return NextResponse.json(
                    { error: "Vui lòng nhập tên bậc thâm niên.", debug: "Missing tier name" },
                    { status: 400 }
                );
            }
            if (maxMonths !== null && maxMonths <= minMonths) {
                return NextResponse.json(
                    {
                        error: "Số tháng kết thúc phải lớn hơn số tháng bắt đầu.",
                        debug: "Invalid range",
                    },
                    { status: 400 }
                );
            }

            const existingRows = await sql`SELECT * FROM seniority_tiers`;
            const existingTiers = existingRows.map(mapSeniorityTierRow);
            const overlap = findOverlappingSeniorityTier({ minMonths, maxMonths }, existingTiers, id);
            if (overlap) {
                return NextResponse.json(
                    {
                        error: `Khoảng tháng bị chồng chéo với bậc "${overlap.name}" (${overlap.minMonths} - ${overlap.maxMonths ?? "trở lên"} tháng).`,
                        debug: "Overlapping seniority tier",
                    },
                    { status: 409 }
                );
            }

            await sql`
        UPDATE seniority_tiers
        SET
          name = ${name},
          min_months = ${minMonths},
          max_months = ${maxMonths},
          allowance_amount = 0,
          bonus_percent_base_salary = ${Math.max(0, Number(p.bonusPercentBaseSalary || 0))},
          note = ${p.note?.trim() || null},
          updated_at = NOW()
        WHERE id = ${id}::uuid
      `;
            return NextResponse.json({ success: true });
        }

        return NextResponse.json(
            { error: "Loại cấu hình không hợp lệ.", debug: "Invalid target" },
            { status: 400 }
        );
    } catch (err) {
        console.error("Failed:", err);
        return NextResponse.json(
            {
                error: "Không thể cập nhật cấu hình.",
                debug: err instanceof Error ? err.message : "Unknown payroll rule PUT error",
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
        await ensurePayrollRulesSchema();
        const { id } = await context.params;
        const target = req.nextUrl.searchParams.get("target");

        if (target === "commission") {
            await sql`DELETE FROM commission_rules WHERE id = ${id}::uuid`;
            return NextResponse.json({ success: true });
        }
        if (target === "seniority") {
            await sql`DELETE FROM seniority_tiers WHERE id = ${id}::uuid`;
            return NextResponse.json({ success: true });
        }

        return NextResponse.json(
            { error: "Thiếu tham số target cần xóa.", debug: "Missing target query param" },
            { status: 400 }
        );
    } catch (err) {
        console.error("Failed:", err);
        return NextResponse.json(
            {
                error: "Không thể xóa cấu hình.",
                debug: err instanceof Error ? err.message : "Unknown payroll rule DELETE error",
            },
            { status: 500 }
        );
    }
}