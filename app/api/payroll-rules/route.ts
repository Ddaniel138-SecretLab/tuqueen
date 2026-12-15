import { NextRequest, NextResponse } from "next/server";
import { ensurePayrollRulesSchema, sql } from "@/lib/db";
import {
    getCurrentMasterRules,
    mapCommissionRuleRow,
    mapSeniorityTierRow,
    normalizePolicySettings,
    recordPayrollAuditLog,
} from "@/app/helpers/payroll-audit.server";
import {
    findOverlappingSeniorityTier,
    formatDayOptionLabel,
    validateCommissionRulePayload,
    validateSeniorityTierPayload,
} from "@/app/helpers/payroll-rules";
import { DEFAULT_COMMISSION_REVENUE_SOURCE } from "@/app/helpers/commission/constants";
import {
    CommissionRevenueSource,
    CommissionRuleUpsertPayload,
    CommissionWorkDaysMode,
    PayrollRulesOverviewResponse,
    SeniorityTierUpsertPayload,
} from "@/types/hr";

function normalizeRevenueSource(raw: unknown): CommissionRevenueSource {
    const val = String(raw ?? "");
    if (
        val === "BRANCH_REVENUE" ||
        val === "COMPANY_REVENUE" ||
        val === "INDIVIDUAL_REVENUE"
    ) {
        return val;
    }
    return DEFAULT_COMMISSION_REVENUE_SOURCE;
}

function normalizeWorkDaysMode(raw: unknown): CommissionWorkDaysMode {
    const val = String(raw ?? "NONE");
    if (val === "PRORATE_STANDARD") {
        return "PRORATE_STANDARD_CAPPED";
    }
    if (
        val === "NONE" ||
        val === "MIN_THRESHOLD" ||
        val === "PRORATE_STANDARD_CAPPED" ||
        val === "PRORATE_STANDARD_UNCAPPED" ||
        val === "ACTUAL_POOL_SHARE"
    ) {
        return val;
    }
    return "NONE";
}

export async function GET() {
    try {
        await ensurePayrollRulesSchema();
        const master = await getCurrentMasterRules();

        const posRows = await sql`
      SELECT DISTINCT TRIM(position) AS pos
      FROM employees
      WHERE position IS NOT NULL AND TRIM(position) <> ''
      ORDER BY pos ASC
    `;
        const importedPositions = posRows.map((r) => String(r.pos));
        const configuredSet = new Set(
            master.commissionRules.map((r) => r.position.trim().toLowerCase())
        );
        const unconfiguredPositions = importedPositions.filter(
            (p) => !configuredSet.has(p.trim().toLowerCase())
        );

        const payload: PayrollRulesOverviewResponse = {
            commissionRules: master.commissionRules,
            seniorityTiers: master.seniorityTiers,
            policy: master.policy,
            importedPositions,
            unconfiguredPositions,
        };

        return NextResponse.json(payload);
    } catch (err) {
        console.error("[GET /api/payroll-rules] Failed:", err);
        return NextResponse.json(
            { error: "Không thể tải cấu hình hoa hồng và thưởng thâm niên." },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        await ensurePayrollRulesSchema();
        const body = (await req.json()) as Record<string, unknown>;
        const action = String(body.action ?? "");

        if (action === "UPSERT_COMMISSION_RULE") {
            const id = body.id ? String(body.id) : null;
            const rawData = (body.data ?? {}) as Partial<CommissionRuleUpsertPayload>;
            const cleanPayload: CommissionRuleUpsertPayload = {
                position: String(rawData.position ?? "").trim(),
                revenueSource: normalizeRevenueSource(rawData.revenueSource),
                calculationType:
                    rawData.calculationType === "FIXED_AMOUNT" ? "FIXED_AMOUNT" : "PERCENT_REVENUE",
                commissionRate: Math.max(0, Number(rawData.commissionRate ?? 0)),
                fixedAmount: Math.max(0, Math.round(Number(rawData.fixedAmount ?? 0))),
                minRevenueThreshold: Math.max(0, Math.round(Number(rawData.minRevenueThreshold ?? 0))),
                workDaysMode: normalizeWorkDaysMode(rawData.workDaysMode),
                minWorkDays: Math.max(0, Number(rawData.minWorkDays ?? 0)),
                note: rawData.note ? String(rawData.note).trim() : null,
                isActive: Boolean(rawData.isActive ?? true),
            };

            const errMsg = validateCommissionRulePayload(cleanPayload);
            if (errMsg) {
                return NextResponse.json({ error: errMsg }, { status: 400 });
            }

            const dupRows = id
                ? await sql`
            SELECT id FROM commission_rules
            WHERE LOWER(TRIM(position)) = LOWER(${cleanPayload.position}) AND id <> ${id}::uuid
            LIMIT 1
          `
                : await sql`
            SELECT id FROM commission_rules
            WHERE LOWER(TRIM(position)) = LOWER(${cleanPayload.position})
            LIMIT 1
          `;
            if (dupRows.length > 0) {
                return NextResponse.json(
                    { error: `Chức vụ "${cleanPayload.position}" đã có quy tắc hoa hồng.` },
                    { status: 400 }
                );
            }

            if (id) {
                const prevRows = await sql`SELECT * FROM commission_rules WHERE id = ${id}::uuid LIMIT 1`;
                if (prevRows.length === 0) {
                    return NextResponse.json({ error: "Không tìm thấy quy tắc hoa hồng." }, { status: 404 });
                }
                const before = mapCommissionRuleRow(prevRows[0]);

                const updated = await sql`
          UPDATE commission_rules
          SET
            position = ${cleanPayload.position},
            revenue_source = ${cleanPayload.revenueSource},
            calculation_type = ${cleanPayload.calculationType},
            commission_rate = ${cleanPayload.commissionRate},
            fixed_amount = ${cleanPayload.fixedAmount},
            min_revenue_threshold = ${cleanPayload.minRevenueThreshold},
            work_days_mode = ${cleanPayload.workDaysMode},
            min_work_days = ${cleanPayload.minWorkDays},
            note = ${cleanPayload.note},
            is_active = ${cleanPayload.isActive},
            updated_at = NOW()
          WHERE id = ${id}::uuid
          RETURNING *
        `;
                const after = mapCommissionRuleRow(updated[0]);

                await recordPayrollAuditLog({
                    entityType: "COMMISSION_RULE",
                    entityId: after.id,
                    entityLabel: `Hoa hồng: ${after.position}`,
                    action: "UPDATE",
                    beforeState: before,
                    afterState: after,
                    summary: `Cập nhật quy tắc hoa hồng chức vụ "${after.position}".`,
                });

                return NextResponse.json({ rule: after });
            }

            const inserted = await sql`
        INSERT INTO commission_rules (
          position, revenue_source, calculation_type, commission_rate, fixed_amount,
          min_revenue_threshold, work_days_mode, min_work_days, note, is_active
        ) VALUES (
          ${cleanPayload.position},
          ${cleanPayload.revenueSource},
          ${cleanPayload.calculationType},
          ${cleanPayload.commissionRate},
          ${cleanPayload.fixedAmount},
          ${cleanPayload.minRevenueThreshold},
          ${cleanPayload.workDaysMode},
          ${cleanPayload.minWorkDays},
          ${cleanPayload.note},
          ${cleanPayload.isActive}
        )
        RETURNING *
      `;
            const created = mapCommissionRuleRow(inserted[0]);

            await recordPayrollAuditLog({
                entityType: "COMMISSION_RULE",
                entityId: created.id,
                entityLabel: `Hoa hồng: ${created.position}`,
                action: "CREATE",
                beforeState: null,
                afterState: created,
                summary: `Tạo mới quy tắc hoa hồng cho chức vụ "${created.position}".`,
            });

            return NextResponse.json({ rule: created });
        }

        if (action === "UPSERT_SENIORITY_TIER") {
            const id = body.id ? String(body.id) : null;
            const rawData = (body.data ?? {}) as SeniorityTierUpsertPayload;
            const cleanPayload: SeniorityTierUpsertPayload = {
                name: String(rawData.name ?? "").trim(),
                minMonths: Math.floor(Number(rawData.minMonths ?? 0)),
                maxMonths:
                    rawData.maxMonths === null || rawData.maxMonths === undefined || rawData.maxMonths === ("" as unknown)
                        ? null
                        : Math.floor(Number(rawData.maxMonths)),
                bonusPercentBaseSalary: Math.max(0, Number(rawData.bonusPercentBaseSalary ?? 0)),
                note: rawData.note ? String(rawData.note).trim() : null,
            };

            const errMsg = validateSeniorityTierPayload(cleanPayload);
            if (errMsg) {
                return NextResponse.json({ error: errMsg }, { status: 400 });
            }

            const existingRows = await sql`SELECT * FROM seniority_tiers ORDER BY min_months ASC`;
            const existingTiers = existingRows.map(mapSeniorityTierRow);
            const overlap = findOverlappingSeniorityTier(cleanPayload, existingTiers, id ?? undefined);
            if (overlap) {
                return NextResponse.json(
                    { error: `Khoảng tháng bị chồng chéo với bậc "${overlap.name}".` },
                    { status: 400 }
                );
            }

            if (id) {
                const before = existingTiers.find((t) => t.id === id) ?? null;
                const updated = await sql`
          UPDATE seniority_tiers
          SET
            name = ${cleanPayload.name},
            min_months = ${cleanPayload.minMonths},
            max_months = ${cleanPayload.maxMonths},
            bonus_percent_base_salary = ${cleanPayload.bonusPercentBaseSalary},
            note = ${cleanPayload.note},
            updated_at = NOW()
          WHERE id = ${id}::uuid
          RETURNING *
        `;
                const after = mapSeniorityTierRow(updated[0]);

                await recordPayrollAuditLog({
                    entityType: "SENIORITY_TIER",
                    entityId: after.id,
                    entityLabel: `Thâm niên: ${after.name}`,
                    action: "UPDATE",
                    beforeState: before,
                    afterState: after,
                    summary: `Cập nhật bậc thâm niên "${after.name}" (${after.bonusPercentBaseSalary}% lương cơ bản).`,
                });

                return NextResponse.json({ tier: after });
            }

            const inserted = await sql`
        INSERT INTO seniority_tiers (
          name, min_months, max_months, bonus_percent_base_salary, note
        ) VALUES (
          ${cleanPayload.name},
          ${cleanPayload.minMonths},
          ${cleanPayload.maxMonths},
          ${cleanPayload.bonusPercentBaseSalary},
          ${cleanPayload.note}
        )
        RETURNING *
      `;
            const created = mapSeniorityTierRow(inserted[0]);

            await recordPayrollAuditLog({
                entityType: "SENIORITY_TIER",
                entityId: created.id,
                entityLabel: `Thâm niên: ${created.name}`,
                action: "CREATE",
                beforeState: null,
                afterState: created,
                summary: `Tạo bậc thâm niên "${created.name}" (${created.bonusPercentBaseSalary}% lương cơ bản).`,
            });

            return NextResponse.json({ tier: created });
        }

        return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
    } catch (err) {
        console.error("[POST /api/payroll-rules] Failed:", err);
        return NextResponse.json(
            { error: "Lỗi xử lý dữ liệu quy tắc lương." },
            { status: 500 }
        );
    }
}

export async function PUT(req: NextRequest) {
    try {
        await ensurePayrollRulesSchema();
        const body = await req.json();

        const prevRows = await sql`SELECT * FROM payroll_policy_settings WHERE id = 1 LIMIT 1`;
        const beforePolicy = normalizePolicySettings(prevRows[0]);
        const nextPolicy = normalizePolicySettings(body);

        const updated = await sql`
      UPDATE payroll_policy_settings
      SET
        seniority_base_date = ${nextPolicy.seniorityBaseDate},
        seniority_counting_mode = ${nextPolicy.seniorityCountingMode},
        seniority_rejoin_policy = ${nextPolicy.seniorityRejoinPolicy},
        seniority_resigned_policy = ${nextPolicy.seniorityResignedPolicy},
        commission_cutoff_day = ${nextPolicy.commissionCutoffDay},
        commission_cutoff_month_offset = ${nextPolicy.commissionCutoffMonthOffset},
        commission_payout_day = ${nextPolicy.commissionPayoutDay},
        commission_payout_month_offset = ${nextPolicy.commissionPayoutMonthOffset},
        seniority_cutoff_day = ${nextPolicy.seniorityCutoffDay},
        seniority_cutoff_month_offset = ${nextPolicy.seniorityCutoffMonthOffset},
        seniority_payout_day = ${nextPolicy.seniorityPayoutDay},
        seniority_payout_month_offset = ${nextPolicy.seniorityPayoutMonthOffset},
        updated_at = NOW()
      WHERE id = 1
      RETURNING *
    `;

        const savedPolicy = normalizePolicySettings(updated[0] ?? nextPolicy);

        await recordPayrollAuditLog({
            entityType: "SENIORITY_POLICY",
            entityId: "1",
            entityLabel: "Lịch chốt, thanh toán & Quy tắc thâm niên",
            action: "UPDATE",
            beforeState: beforePolicy,
            afterState: savedPolicy,
            summary: `Cập nhật lịch chốt/thanh toán: Hoa hồng (chốt ${formatDayOptionLabel(
                savedPolicy.commissionCutoffDay
            )} ${savedPolicy.commissionCutoffMonthOffset === 1 ? "T+1" : "T"}, trả ${formatDayOptionLabel(
                savedPolicy.commissionPayoutDay
            )} ${savedPolicy.commissionPayoutMonthOffset === 1 ? "T+1" : "T"}); Thâm niên (chốt ${formatDayOptionLabel(
                savedPolicy.seniorityCutoffDay
            )} ${savedPolicy.seniorityCutoffMonthOffset === 1 ? "T+1" : "T"}, trả ${formatDayOptionLabel(
                savedPolicy.seniorityPayoutDay
            )} ${savedPolicy.seniorityPayoutMonthOffset === 1 ? "T+1" : "T"}).`,
        });

        return NextResponse.json({ policy: savedPolicy });
    } catch (err) {
        console.error("[PUT /api/payroll-rules] Failed:", err);
        return NextResponse.json(
            { error: "Không thể cập nhật lịch chốt và chính sách." },
            { status: 500 }
        );
    }
}

export async function DELETE(req: NextRequest) {
    try {
        await ensurePayrollRulesSchema();
        const { searchParams } = new URL(req.url);
        const entityType = searchParams.get("entityType");
        const id = searchParams.get("id");

        if (!entityType || !id) {
            return NextResponse.json({ error: "Thiếu tham số xóa." }, { status: 400 });
        }

        if (entityType === "COMMISSION_RULE") {
            const prevRows = await sql`SELECT * FROM commission_rules WHERE id = ${id}::uuid LIMIT 1`;
            if (prevRows.length === 0) {
                return NextResponse.json({ error: "Không tìm thấy quy tắc." }, { status: 404 });
            }
            const before = mapCommissionRuleRow(prevRows[0]);
            await sql`DELETE FROM commission_rules WHERE id = ${id}::uuid`;

            await recordPayrollAuditLog({
                entityType: "COMMISSION_RULE",
                entityId: id,
                entityLabel: `Hoa hồng: ${before.position}`,
                action: "DELETE",
                beforeState: before,
                afterState: null,
                summary: `Xóa quy tắc hoa hồng chức vụ "${before.position}".`,
            });
            return NextResponse.json({ success: true });
        }

        if (entityType === "SENIORITY_TIER") {
            const prevRows = await sql`SELECT * FROM seniority_tiers WHERE id = ${id}::uuid LIMIT 1`;
            if (prevRows.length === 0) {
                return NextResponse.json({ error: "Không tìm thấy bậc thâm niên." }, { status: 404 });
            }
            const before = mapSeniorityTierRow(prevRows[0]);
            await sql`DELETE FROM seniority_tiers WHERE id = ${id}::uuid`;

            await recordPayrollAuditLog({
                entityType: "SENIORITY_TIER",
                entityId: id,
                entityLabel: `Thâm niên: ${before.name}`,
                action: "DELETE",
                beforeState: before,
                afterState: null,
                summary: `Xóa bậc thâm niên "${before.name}".`,
            });
            return NextResponse.json({ success: true });
        }

        return NextResponse.json({ error: "Loại đối tượng xóa không hợp lệ." }, { status: 400 });
    } catch (err) {
        console.error("[DELETE /api/payroll-rules] Failed:", err);
        return NextResponse.json({ error: "Không thể xóa dữ liệu." }, { status: 500 });
    }
}