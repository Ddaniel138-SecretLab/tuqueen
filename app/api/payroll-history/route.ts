import { NextRequest, NextResponse } from "next/server";
import { ensurePayrollRulesSchema, sql } from "@/lib/db";
import {
    mapCommissionRuleRow,
    mapSeniorityTierRow,
    mapSnapshotRow,
    recordPayrollAuditLog,
    resolveMonthSnapshotForCalculation,
} from "@/app/helpers/payroll-audit.server";
import {
    createPeriodBackup,
    listPeriodBackups,
    recalculateMonthCommissions,
    restorePeriodBackup,
} from "@/app/helpers/payroll-backup.server";
import { MAX_VALID_WORK_DAYS } from "@/app/helpers/commission/constants";
import {
    calculateSeniorityBonus,
    calculateSeniorityMonths,
    getCurrentYearMonth,
    getStandardWorkDaysForMonth,
    isEmployeeResignedForPeriod,
    isValidYearMonth,
    matchSeniorityTier,
    parseYearMonth,
    resolveCycleIsoDate,
} from "@/app/helpers/payroll-rules";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolvePayoutTargets(rawTargets: unknown): { payComm: boolean; paySen: boolean } {
    if (!Array.isArray(rawTargets) || rawTargets.length === 0) {
        return { payComm: true, paySen: true };
    }
    const normalized = rawTargets.map((item) => String(item).toUpperCase());
    const payComm = normalized.includes("COMMISSION");
    const paySen = normalized.includes("SENIORITY");
    if (!payComm && !paySen) {
        return { payComm: true, paySen: true };
    }
    return { payComm, paySen };
}

function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
    const parsed = parseYearMonth(yearMonth);
    if (!parsed) return yearMonth;
    const total = parsed.year * 12 + (parsed.month - 1) + deltaMonths;
    const y = Math.floor(total / 12);
    const m = (total % 12) + 1;
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}
import {
    ExcelPayoutImportRow,
    MonthlyPayrollPayoutRecord,
    MonthlyRevenueInput,
    PayrollBackupScope,
    PayrollHistoryResponse,
    PayrollRuleAuditLog,
} from "@/types/hr";

function mapPayoutRow(row: Record<string, unknown>): MonthlyPayrollPayoutRecord {
    return {
        id: String(row.id),
        month: String(row.month),
        employeeId: String(row.employee_id),
        employeeCode: String(row.employee_code),
        employeeName: String(row.employee_name),
        branch: row.branch ? String(row.branch) : null,
        position: String(row.position),
        baseSalarySnapshot: Number(row.base_salary_snapshot ?? 0),
        revenueAmount: Number(row.revenue_amount ?? 0),
        workDays: Number(row.work_days ?? 0),
        standardWorkDaysSnapshot: Number(row.standard_work_days_snapshot ?? 0),
        appliedCommissionRule: row.applied_commission_rule
            ? mapCommissionRuleRow(row.applied_commission_rule)
            : null,
        commissionAmount: Number(row.commission_amount ?? 0),
        commissionExplanation: row.commission_explanation ? String(row.commission_explanation) : null,
        seniorityMonths: Number(row.seniority_months ?? 0),
        appliedSeniorityTier: row.applied_seniority_tier
            ? mapSeniorityTierRow(row.applied_seniority_tier)
            : null,
        seniorityBonusAmount: Number(row.seniority_bonus_amount ?? 0),
        totalPayoutAmount: Number(row.total_payout_amount ?? 0),
        paymentStatus: row.payment_status === "PAID" ? "PAID" : "PENDING",
        paidAt: row.paid_at ? String(row.paid_at) : null,
        commissionPaymentStatus:
            row.commission_payment_status === "PAID" ? "PAID" : "PENDING",
        commissionPaidAt: row.commission_paid_at ? String(row.commission_paid_at) : null,
        seniorityPaymentStatus:
            row.seniority_payment_status === "PAID" ? "PAID" : "PENDING",
        seniorityPaidAt: row.seniority_paid_at ? String(row.seniority_paid_at) : null,
        paymentNote: row.payment_note ? String(row.payment_note) : null,
        updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    };
}

function mapAuditRow(row: Record<string, unknown>): PayrollRuleAuditLog {
    return {
        id: String(row.id),
        entityType: String(row.entity_type) as PayrollRuleAuditLog["entityType"],
        entityId: String(row.entity_id),
        entityLabel: String(row.entity_label),
        action: String(row.action) as PayrollRuleAuditLog["action"],
        beforeState: row.before_state ?? null,
        afterState: row.after_state ?? null,
        summary: String(row.summary),
        createdAt: String(row.created_at),
    };
}

export async function GET(req: NextRequest) {
    try {
        await ensurePayrollRulesSchema();
        const { searchParams } = new URL(req.url);
        const month = (searchParams.get("month") || getCurrentYearMonth()).trim();
        if (!isValidYearMonth(month)) {
            return NextResponse.json(
                { error: "Định dạng tháng không hợp lệ (cần YYYY-MM)." },
                { status: 400 }
            );
        }

        const currentYm = getCurrentYearMonth();
        const prevYm = shiftYearMonth(currentYm, -1);

        const [monthRows, snapshotRows, payoutRows, auditRows, backups] = await Promise.all([
            sql`SELECT month, is_locked, is_skipped FROM payroll_monthly_snapshots ORDER BY month DESC`,
            sql`SELECT * FROM payroll_monthly_snapshots WHERE month = ${month} LIMIT 1`,
            sql`
        SELECT * FROM monthly_payroll_payouts
        WHERE month = ${month}
        ORDER BY employee_code ASC, employee_name ASC
      `,
            sql`
        SELECT * FROM payroll_rule_audit_logs
        ORDER BY created_at DESC
        LIMIT 300
      `,
            listPeriodBackups(month),
        ]);

        const monthSet = new Set<string>([month, currentYm]);
        for (let offset = -12; offset <= 1; offset += 1) {
            monthSet.add(shiftYearMonth(currentYm, offset));
        }
        let prevRow: Record<string, unknown> | undefined;
        for (const r of monthRows) {
            if (r.month) {
                const m = String(r.month);
                monthSet.add(m);
                if (m === prevYm) prevRow = r;
            }
        }

        const previousMonthAlert: PayrollHistoryResponse["previousMonthAlert"] = !prevRow
            ? { month: prevYm, status: "NOT_CREATED" }
            : !prevRow.is_locked && !prevRow.is_skipped
              ? { month: prevYm, status: "OPEN" }
              : null;

        const payload: PayrollHistoryResponse = {
            month,
            availableMonths: Array.from(monthSet).sort((a, b) => b.localeCompare(a)),
            snapshot: snapshotRows[0] ? mapSnapshotRow(snapshotRows[0]) : null,
            payouts: payoutRows.map(mapPayoutRow),
            auditLogs: auditRows.map(mapAuditRow),
            backups,
            previousMonthAlert,
        };

        return NextResponse.json(payload);
    } catch (err) {
        console.error("[GET /api/payroll-history] Failed:", err);
        return NextResponse.json(
            { error: "Không thể tải lịch sử và bảng kê theo tháng." },
            { status: 500 }
        );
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

        if (action === "GENERATE_MONTH") {
            const forceSync = Boolean(body.syncCurrentRules);
            const snapshot = await resolveMonthSnapshotForCalculation(month, forceSync);

            if (snapshot.isLocked) {
                return NextResponse.json(
                    { error: `Kỳ lương ${month} đã khóa sổ. Vui lòng mở khóa trước khi tính lại.` },
                    { status: 400 }
                );
            }

            const standardWorkDays = getStandardWorkDaysForMonth(month);
            const [employees, existingPayoutRows] = await Promise.all([
                sql`
          SELECT
            id, employee_code, full_name, branch, position, base_salary,
            join_date, official_join_date, rejoin_date, leave_date, is_resigned
          FROM employees
          ORDER BY employee_code ASC
        `,
                sql`SELECT * FROM monthly_payroll_payouts WHERE month = ${month}`,
            ]);

            if (existingPayoutRows.length > 0) {
                await createPeriodBackup({
                    month,
                    scope: "FULL_PAYOUT",
                    label: forceSync ? "Tự động trước Đồng bộ khung mới" : "Tự động trước Tính lại kỳ",
                });
            }

            const existingMap = new Map<string, Record<string, unknown>>();
            for (const row of existingPayoutRows) {
                existingMap.set(String(row.employee_id), row);
            }

            const monthStartIso = `${month}-01`;
            const monthEndIso = resolveCycleIsoDate(month, 31, 0);

            for (const emp of employees) {
                const empId = String(emp.id);
                const existing = existingMap.get(empId);
                const joinDate = String(emp.join_date ?? "");
                const leaveDate = emp.leave_date ? String(emp.leave_date) : null;
                const rejoinDate = emp.rejoin_date ? String(emp.rejoin_date) : null;
                const isResigned = Boolean(emp.is_resigned);

                const resignedInPeriod = isEmployeeResignedForPeriod(
                    { isResigned, leaveDate, rejoinDate },
                    month
                );

                // Khi làm bù tháng cũ hoặc khởi tạo kỳ mới:
                // - Bỏ qua nhân sự mới vào làm sau ngày cuối tháng đó
                // - Bỏ qua nhân sự đã nghỉ việc từ trước đầu tháng đó (trừ khi đã có dòng trong bảng kê)
                if (!existing) {
                    if (joinDate && monthEndIso && joinDate > monthEndIso) {
                        continue;
                    }
                    if (resignedInPeriod && (!leaveDate || leaveDate < monthStartIso)) {
                        continue;
                    }
                }

                const position = String(emp.position ?? "");
                const branch = emp.branch ? String(emp.branch) : null;
                const baseSalary = Math.max(0, Math.round(Number(emp.base_salary ?? 0)));

                const revenueAmount = existing ? Math.max(0, Math.round(Number(existing.revenue_amount ?? 0))) : 0;

                // Nhân viên đã nghỉ việc không được tính công chuẩn; nếu quay lại làm việc thì cấp lại công chuẩn
                let workDays = standardWorkDays;
                if (resignedInPeriod) {
                    workDays = 0;
                } else if (existing) {
                    const prevWorkDays = Number(existing.work_days ?? standardWorkDays);
                    const prevExplanation = String(existing.commission_explanation ?? "");
                    const wasMarkedResignedZero =
                        prevWorkDays === 0 && prevExplanation.includes("nghỉ việc");
                    workDays = wasMarkedResignedZero ? standardWorkDays : prevWorkDays;
                }

                const seniorityMonths = calculateSeniorityMonths(
                    {
                        joinDate,
                        officialJoinDate: emp.official_join_date ? String(emp.official_join_date) : null,
                        rejoinDate,
                        leaveDate,
                        isResigned,
                    },
                    snapshot.policy,
                    snapshot.seniorityCutoffDate
                );

                const appliedTier = matchSeniorityTier(seniorityMonths, snapshot.seniorityTiers);
                const resignedBeforeMonth =
                    resignedInPeriod && (!leaveDate || leaveDate < monthStartIso);
                const seniorityBonusAmount = resignedBeforeMonth
                    ? 0
                    : calculateSeniorityBonus(
                          baseSalary,
                          appliedTier,
                          {
                              isResigned,
                              leaveDate,
                          },
                          snapshot.policy,
                          snapshot.seniorityCutoffDate
                      );

                await sql`
          INSERT INTO monthly_payroll_payouts (
            month, employee_id, employee_code, employee_name, branch, position,
            base_salary_snapshot, revenue_amount, work_days, standard_work_days_snapshot,
            commission_amount, seniority_months, applied_seniority_tier,
            seniority_bonus_amount, total_payout_amount
          ) VALUES (
            ${month},
            ${empId}::uuid,
            ${String(emp.employee_code ?? "")},
            ${String(emp.full_name ?? "")},
            ${branch},
            ${position},
            ${baseSalary},
            ${revenueAmount},
            ${workDays},
            ${standardWorkDays},
            0,
            ${seniorityMonths},
            ${appliedTier ? JSON.stringify(appliedTier) : null}::jsonb,
            ${seniorityBonusAmount},
            ${seniorityBonusAmount}
          )
          ON CONFLICT (month, employee_id)
          DO UPDATE SET
            employee_code = EXCLUDED.employee_code,
            employee_name = EXCLUDED.employee_name,
            branch = EXCLUDED.branch,
            position = EXCLUDED.position,
            base_salary_snapshot = EXCLUDED.base_salary_snapshot,
            work_days = EXCLUDED.work_days,
            standard_work_days_snapshot = EXCLUDED.standard_work_days_snapshot,
            seniority_months = EXCLUDED.seniority_months,
            applied_seniority_tier = EXCLUDED.applied_seniority_tier,
            seniority_bonus_amount = EXCLUDED.seniority_bonus_amount,
            updated_at = NOW()
        `;
            }

            const calc = await recalculateMonthCommissions(month, snapshot);
            return NextResponse.json({
                success: true,
                standardWorkDays: calc.standardWorkDays,
                warnings: calc.warnings,
            });
        }

        if (action === "IMPORT_EXCEL_METRICS") {
            const snapshot = await resolveMonthSnapshotForCalculation(month, false);
            if (snapshot.isLocked) {
                return NextResponse.json(
                    { error: `Kỳ lương ${month} đã khóa sổ, không thể import dữ liệu.` },
                    { status: 400 }
                );
            }

            const standardWorkDays = getStandardWorkDaysForMonth(month);
            const importRows = Array.isArray(body.rows) ? (body.rows as ExcelPayoutImportRow[]) : [];

            await createPeriodBackup({
                month,
                scope: "COMMISSION",
                label: `Tự động trước Import Excel (${importRows.length} dòng)`,
            });

            const empRows = await sql`
        SELECT id, is_resigned, leave_date, rejoin_date FROM employees
      `;
            const empMap = new Map<string, Record<string, unknown>>();
            for (const e of empRows) {
                empMap.set(String(e.id), e);
            }

            let updatedCount = 0;
            const resignedSkippedWarnings: string[] = [];

            for (const item of importRows) {
                const code = String(item.employeeCode ?? "").trim();
                if (!code) continue;

                const existingRows = await sql`
          SELECT id, employee_id, employee_name FROM monthly_payroll_payouts
          WHERE month = ${month} AND LOWER(employee_code) = LOWER(${code})
          LIMIT 1
        `;
                if (existingRows.length === 0) continue;

                const payoutRow = existingRows[0];
                const emp = empMap.get(String(payoutRow.employee_id));
                const resignedInPeriod = emp
                    ? isEmployeeResignedForPeriod(
                          {
                              isResigned: Boolean(emp.is_resigned),
                              leaveDate: emp.leave_date ? String(emp.leave_date) : null,
                              rejoinDate: emp.rejoin_date ? String(emp.rejoin_date) : null,
                          },
                          month
                      )
                    : false;

                if (resignedInPeriod) {
                    resignedSkippedWarnings.push(
                        `${String(payoutRow.employee_name ?? code)} (${code}) đã nghỉ việc nên giữ 0 công và 0đ hoa hồng.`
                    );
                    continue;
                }

                const safeRevenue = Math.max(0, Math.round(Number(item.revenueAmount ?? 0)));
                const rawWork = Number(item.workDays);
                const safeWorkDays =
                    Number.isFinite(rawWork) && rawWork >= 0
                        ? Math.min(MAX_VALID_WORK_DAYS, Number(rawWork.toFixed(2)))
                        : standardWorkDays;

                await sql`
          UPDATE monthly_payroll_payouts
          SET
            revenue_amount = ${safeRevenue},
            work_days = ${safeWorkDays},
            standard_work_days_snapshot = ${standardWorkDays},
            updated_at = NOW()
          WHERE id = ${payoutRow.id}::uuid
        `;
                updatedCount += 1;
            }

            const calc = await recalculateMonthCommissions(month, snapshot);

            await recordPayrollAuditLog({
                entityType: "EXCEL_IMPORT",
                entityId: month,
                entityLabel: `Import Excel kỳ ${month}`,
                action: "IMPORT",
                beforeState: null,
                afterState: {
                    importedCount: updatedCount,
                    totalSubmitted: importRows.length,
                    standardWorkDays: calc.standardWorkDays,
                    maxValidWorkDays: MAX_VALID_WORK_DAYS,
                },
                summary: `Import Excel doanh thu & ngày công cho ${updatedCount}/${importRows.length} nhân viên kỳ ${month} (Công chuẩn: ${calc.standardWorkDays} ngày).`,
            });

            return NextResponse.json({
                updatedCount,
                standardWorkDays: calc.standardWorkDays,
                warnings: [...resignedSkippedWarnings, ...calc.warnings],
            });
        }

        if (action === "UPDATE_SINGLE_PAYOUT") {
            const payoutId = String(body.payoutId ?? "");
            if (!UUID_REGEX.test(payoutId)) {
                return NextResponse.json({ error: "Mã bản ghi không hợp lệ." }, { status: 400 });
            }
            const snapshot = await resolveMonthSnapshotForCalculation(month, false);
            if (snapshot.isLocked) {
                return NextResponse.json(
                    { error: `Kỳ lương ${month} đã khóa sổ, không thể chỉnh sửa.` },
                    { status: 400 }
                );
            }

            const rows = await sql`
        SELECT p.id, p.employee_id, p.employee_name, e.is_resigned, e.leave_date, e.rejoin_date
        FROM monthly_payroll_payouts p
        LEFT JOIN employees e ON e.id = p.employee_id
        WHERE p.id = ${payoutId}::uuid AND p.month = ${month}
        LIMIT 1
      `;
            if (rows.length === 0) {
                return NextResponse.json({ error: "Không tìm thấy bản ghi bảng kê." }, { status: 404 });
            }

            const row = rows[0];
            const resignedInPeriod = isEmployeeResignedForPeriod(
                {
                    isResigned: Boolean(row.is_resigned),
                    leaveDate: row.leave_date ? String(row.leave_date) : null,
                    rejoinDate: row.rejoin_date ? String(row.rejoin_date) : null,
                },
                month
            );
            if (resignedInPeriod) {
                return NextResponse.json(
                    {
                        error:
                            "Nhân viên này đã nghỉ việc trong kỳ nên không tính công chuẩn và hoa hồng. Hãy cập nhật Ngày gia nhập lại nếu nhân viên đã quay lại làm việc.",
                    },
                    { status: 400 }
                );
            }

            await createPeriodBackup({
                month,
                scope: "COMMISSION",
                label: `Tự động trước sửa công/DT (${String(row.employee_name ?? "")})`,
            });

            const standardWorkDays = getStandardWorkDaysForMonth(month);
            const safeRevenue = Math.max(0, Math.round(Number(body.revenueAmount ?? 0)));
            const rawWork = Number(body.workDays ?? standardWorkDays);
            const safeWorkDays = Math.min(
                MAX_VALID_WORK_DAYS,
                Math.max(0, Number.isFinite(rawWork) ? Number(rawWork.toFixed(2)) : standardWorkDays)
            );
            const note = body.paymentNote ? String(body.paymentNote).trim() : null;

            await sql`
        UPDATE monthly_payroll_payouts
        SET
          revenue_amount = ${safeRevenue},
          work_days = ${safeWorkDays},
          standard_work_days_snapshot = ${standardWorkDays},
          payment_note = ${note},
          updated_at = NOW()
        WHERE id = ${payoutId}::uuid AND month = ${month}
      `;

            const calc = await recalculateMonthCommissions(month, snapshot);
            return NextResponse.json({ success: true, warnings: calc.warnings });
        }

        if (action === "SAVE_REVENUES") {
            const snapshot = await resolveMonthSnapshotForCalculation(month, false);
            if (snapshot.isLocked) {
                return NextResponse.json(
                    { error: `Kỳ lương ${month} đã khóa sổ, không thể cập nhật doanh thu.` },
                    { status: 400 }
                );
            }

            const rawRev = (body.revenues ?? {}) as Partial<MonthlyRevenueInput>;
            const nextRevenues: MonthlyRevenueInput = {
                yearMonth: month,
                branchRevenues: (rawRev.branchRevenues ?? {}) as Record<string, number>,
                extraCompanyRevenue: Number(rawRev.extraCompanyRevenue ?? 0),
                companyTotalRevenueOverride:
                    rawRev.companyTotalRevenueOverride !== null &&
                    rawRev.companyTotalRevenueOverride !== undefined
                        ? Number(rawRev.companyTotalRevenueOverride)
                        : null,
            };

            await createPeriodBackup({
                month,
                scope: "COMMISSION",
                label: "Tự động trước cập nhật Doanh thu chi nhánh/công ty",
            });

            await sql`
        UPDATE payroll_monthly_snapshots
        SET revenues_snapshot = ${JSON.stringify(nextRevenues)}::jsonb, updated_at = NOW()
        WHERE month = ${month}
      `;

            snapshot.revenuesSnapshot = nextRevenues;
            const calc = await recalculateMonthCommissions(month, snapshot);
            return NextResponse.json({ success: true, warnings: calc.warnings });
        }

        if (action === "CREATE_BACKUP") {
            const rawScope = String(body.scope ?? "FULL_PAYOUT");
            const scope: PayrollBackupScope =
                rawScope === "COMMISSION" || rawScope === "SENIORITY" ? rawScope : "FULL_PAYOUT";
            const scopeLabel =
                scope === "COMMISSION"
                    ? "Hoa hồng"
                    : scope === "SENIORITY"
                      ? "Thâm niên"
                      : "Tổng bảng lương";
            const label = String(body.label ?? "").trim() || `Sao lưu thủ công (${scopeLabel})`;

            const backup = await createPeriodBackup({ month, scope, label });
            if (!backup) {
                return NextResponse.json(
                    { error: "Chưa có dữ liệu kỳ lương để sao lưu." },
                    { status: 400 }
                );
            }
            return NextResponse.json({ backup });
        }

        if (action === "ROLLBACK_BACKUP") {
            const backupId = String(body.backupId ?? "");
            if (!UUID_REGEX.test(backupId)) {
                return NextResponse.json({ error: "Mã bản sao lưu không hợp lệ." }, { status: 400 });
            }
            const snapshot = await resolveMonthSnapshotForCalculation(month, false);
            if (snapshot.isLocked) {
                return NextResponse.json(
                    { error: `Kỳ lương ${month} đã khóa sổ. Vui lòng mở khóa trước khi Rollback.` },
                    { status: 400 }
                );
            }
            const restored = await restorePeriodBackup({ month, backupId });
            return NextResponse.json({ restored });
        }

        if (action === "MARK_PAID" || action === "REVERT_PENDING") {
            const payoutId = String(body.payoutId ?? "");
            if (!UUID_REGEX.test(payoutId)) {
                return NextResponse.json({ error: "Mã bản ghi không hợp lệ." }, { status: 400 });
            }
            const nextStatus = action === "MARK_PAID" ? "PAID" : "PENDING";
            const { payComm, paySen } = resolvePayoutTargets(body.targets);

            const currentRows = await sql`
        SELECT
          payment_status, paid_at,
          commission_payment_status, commission_paid_at,
          seniority_payment_status, seniority_paid_at
        FROM monthly_payroll_payouts
        WHERE id = ${payoutId}::uuid AND month = ${month}
        LIMIT 1
      `;
            if (currentRows.length === 0) {
                return NextResponse.json({ error: "Không tìm thấy bản ghi bảng kê." }, { status: 404 });
            }

            const cur = currentRows[0];
            const nowIso = new Date().toISOString();
            const nextCommStatus = payComm
                ? nextStatus
                : cur.commission_payment_status === "PAID"
                  ? "PAID"
                  : "PENDING";
            const nextCommPaidAt = payComm
                ? nextStatus === "PAID"
                    ? nowIso
                    : null
                : cur.commission_paid_at
                  ? String(cur.commission_paid_at)
                  : null;

            const nextSenStatus = paySen
                ? nextStatus
                : cur.seniority_payment_status === "PAID"
                  ? "PAID"
                  : "PENDING";
            const nextSenPaidAt = paySen
                ? nextStatus === "PAID"
                    ? nowIso
                    : null
                : cur.seniority_paid_at
                  ? String(cur.seniority_paid_at)
                  : null;

            const nextOverallStatus =
                nextCommStatus === "PAID" && nextSenStatus === "PAID" ? "PAID" : "PENDING";
            const nextOverallPaidAt =
                nextOverallStatus === "PAID"
                    ? cur.paid_at
                        ? String(cur.paid_at)
                        : nowIso
                    : null;

            await sql`
        UPDATE monthly_payroll_payouts
        SET
          commission_payment_status = ${nextCommStatus},
          commission_paid_at = ${nextCommPaidAt},
          seniority_payment_status = ${nextSenStatus},
          seniority_paid_at = ${nextSenPaidAt},
          payment_status = ${nextOverallStatus},
          paid_at = ${nextOverallPaidAt},
          updated_at = NOW()
        WHERE id = ${payoutId}::uuid AND month = ${month}
      `;
            return NextResponse.json({ success: true });
        }

        if (action === "MARK_BULK_PAID") {
            const payoutIds = Array.isArray(body.payoutIds)
                ? body.payoutIds.map(String).filter((id) => UUID_REGEX.test(id))
                : [];
            if (payoutIds.length === 0) {
                return NextResponse.json({ error: "Không có bản ghi hợp lệ nào được chọn." }, { status: 400 });
            }
            const { payComm, paySen } = resolvePayoutTargets(body.targets);

            await sql`
        UPDATE monthly_payroll_payouts
        SET
          commission_payment_status = CASE WHEN ${payComm} THEN 'PAID' ELSE commission_payment_status END,
          commission_paid_at = CASE WHEN ${payComm} THEN NOW() ELSE commission_paid_at END,
          seniority_payment_status = CASE WHEN ${paySen} THEN 'PAID' ELSE seniority_payment_status END,
          seniority_paid_at = CASE WHEN ${paySen} THEN NOW() ELSE seniority_paid_at END,
          payment_status = CASE
            WHEN (CASE WHEN ${payComm} THEN 'PAID' ELSE commission_payment_status END) = 'PAID'
             AND (CASE WHEN ${paySen} THEN 'PAID' ELSE seniority_payment_status END) = 'PAID'
            THEN 'PAID'
            ELSE 'PENDING'
          END,
          paid_at = CASE
            WHEN (CASE WHEN ${payComm} THEN 'PAID' ELSE commission_payment_status END) = 'PAID'
             AND (CASE WHEN ${paySen} THEN 'PAID' ELSE seniority_payment_status END) = 'PAID'
            THEN COALESCE(paid_at, NOW())
            ELSE paid_at
          END,
          updated_at = NOW()
        WHERE month = ${month} AND id = ANY(${payoutIds}::uuid[])
      `;
            return NextResponse.json({ success: true });
        }

        if (action === "LOCK_SNAPSHOT" || action === "UNLOCK_SNAPSHOT") {
            const nextLocked = action === "LOCK_SNAPSHOT";
            const snap = await resolveMonthSnapshotForCalculation(month, false);
            await sql`
        UPDATE payroll_monthly_snapshots
        SET is_locked = ${nextLocked}, updated_at = NOW()
        WHERE month = ${month}
      `;

            await recordPayrollAuditLog({
                entityType: "MONTHLY_SNAPSHOT",
                entityId: month,
                entityLabel: `Snapshot kỳ ${month}`,
                action: "SNAPSHOT_LOCK",
                beforeState: { isLocked: snap.isLocked },
                afterState: { isLocked: nextLocked },
                summary: nextLocked
                    ? `Chốt sổ khóa kỳ lương ${month}.`
                    : `Mở khóa kỳ lương ${month} để điều chỉnh.`,
            });

            return NextResponse.json({ success: true });
        }

        if (action === "SKIP_MONTH" || action === "UNSKIP_MONTH") {
            const nextSkipped = action === "SKIP_MONTH";
            const snap = await resolveMonthSnapshotForCalculation(month, false);
            if (snap.isLocked) {
                return NextResponse.json(
                    { error: `Kỳ lương ${month} đã khóa sổ, không thể đổi trạng thái bỏ qua.` },
                    { status: 400 }
                );
            }
            await sql`
        UPDATE payroll_monthly_snapshots
        SET is_skipped = ${nextSkipped}, updated_at = NOW()
        WHERE month = ${month}
      `;
            await recordPayrollAuditLog({
                entityType: "MONTHLY_SNAPSHOT",
                entityId: month,
                entityLabel: `Snapshot kỳ ${month}`,
                action: "UPDATE",
                beforeState: { isSkipped: Boolean(snap.isSkipped) },
                afterState: { isSkipped: nextSkipped },
                summary: nextSkipped
                    ? `Đánh dấu bỏ qua kỳ lương ${month}.`
                    : `Hủy đánh dấu bỏ qua kỳ lương ${month}.`,
            });
            return NextResponse.json({ success: true });
        }

        return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
    } catch (err) {
        console.error("[POST /api/payroll-history] Failed:", err);
        return NextResponse.json(
            { error: "Lỗi xử lý bảng kê theo tháng." },
            { status: 500 }
        );
    }
}