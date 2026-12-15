import { PayrollPolicySettings, PayrollPeriodSummary } from "@/types/hr";
import { formatIsoDateVi, resolveMonthScheduleDates } from "@/app/helpers/payroll-rules";

export type PeriodNoticeActionType =
  | "SWITCH_TO_PERIOD"        // Chuyển sang xử lý kỳ bị thiếu
  | "SKIP_PERIOD"             // Đánh dấu bỏ qua kỳ bị thiếu để làm kỳ hiện tại
  | "LOCK_SNAPSHOT_CURRENT"   // Chốt Snapshot đóng băng công thức & số liệu kỳ hiện tại
  | "REVIEW_CURRENT_PERIOD";  // Kiểm tra bảng lương kỳ hiện tại

export interface PeriodAuditNotice {
  id: string;
  severity: "warning" | "info";
  targetYearMonth: string;
  title: string;
  message: string;
  actions: Array<{
    type: PeriodNoticeActionType;
    label: string;
    targetYearMonth: string;
  }>;
}

/** Lấy danh sách N tháng liền trước `baseYearMonth` (VD: base = "2026-12" -> ["2026-11"]) */
export function getPreviousYearMonths(baseYearMonth: string, count = 2): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(baseYearMonth.trim());
  if (!match) return [];

  let year = Number(match[1]);
  let month = Number(match[2]);
  const result: string[] = [];

  for (let i = 0; i < count; i += 1) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    result.push(`${year}-${String(month).padStart(2, "0")}`);
  }
  return result;
}

/**
 * Quét trạng thái các kỳ lương gần nhất + kỳ hiện tại so với hôm nay (todayIsoDate)
 * để sinh cảnh báo & các lựa chọn xử lý linh hoạt cho Client.
 */
export function auditPayrollPeriods({
  todayIsoDate,
  currentYearMonth,
  policy,
  summaries,
  lookbackMonths = 1,
}: {
  todayIsoDate: string;
  currentYearMonth: string;
  policy: PayrollPolicySettings;
  summaries: PayrollPeriodSummary[];
  lookbackMonths?: number;
}): PeriodAuditNotice[] {
  const notices: PeriodAuditNotice[] = [];
  const summaryMap = new Map(summaries.map((s) => [s.yearMonth, s]));

  // 1. Kiểm tra các kỳ trước đó (VD: tháng 11 khi đang ở tháng 12)
  const prevMonths = getPreviousYearMonths(currentYearMonth, lookbackMonths);
  for (const prevMonth of prevMonths) {
    const info = summaryMap.get(prevMonth);
    if (info?.status === "SKIPPED" || info?.status === "LOCKED_SNAPSHOT") {
      continue;
    }

    if (!info || info.status === "NOT_CREATED") {
      notices.push({
        id: `missing-payroll-${prevMonth}`,
        severity: "warning",
        targetYearMonth: prevMonth,
        title: `Kỳ lương ${prevMonth} chưa được khởi tạo`,
        message: `Hệ thống ghi nhận kỳ ${prevMonth} chưa có bảng lương. Bạn có thể quay lại lập & chốt Snapshot riêng cho ${prevMonth} (với công thức riêng của tháng đó) hoặc đánh dấu bỏ qua để tiếp tục làm kỳ ${currentYearMonth}.`,
        actions: [
          {
            type: "SWITCH_TO_PERIOD",
            label: `Lập bảng lương ${prevMonth}`,
            targetYearMonth: prevMonth,
          },
          {
            type: "SKIP_PERIOD",
            label: `Bỏ qua kỳ ${prevMonth}`,
            targetYearMonth: prevMonth,
          },
        ],
      });
    } else if (info.status === "MISSING_REVENUE" || !info.isCommissionCalculated) {
      notices.push({
        id: `missing-commission-${prevMonth}`,
        severity: "warning",
        targetYearMonth: prevMonth,
        title: `Kỳ ${prevMonth} chưa nhập doanh thu / chưa chia hoa hồng`,
        message: `Bảng công kỳ ${prevMonth} đã tồn tại nhưng chưa hoàn tất chia hoa hồng và chốt Snapshot.`,
        actions: [
          {
            type: "SWITCH_TO_PERIOD",
            label: `Hoàn tất hoa hồng ${prevMonth}`,
            targetYearMonth: prevMonth,
          },
          {
            type: "SKIP_PERIOD",
            label: `Bỏ qua kỳ ${prevMonth}`,
            targetYearMonth: prevMonth,
          },
        ],
      });
    } else if (info.status === "DRAFT_CALCULATED") {
      notices.push({
        id: `unlocked-draft-${prevMonth}`,
        severity: "info",
        targetYearMonth: prevMonth,
        title: `Kỳ ${prevMonth} đang ở trạng thái Nháp (Chưa chốt Snapshot)`,
        message: `Nếu bạn sắp sửa công thức hoa hồng cho tháng ${currentYearMonth}, hãy chốt Snapshot kỳ ${prevMonth} trước để đóng băng công thức cũ của ${prevMonth}.`,
        actions: [
          {
            type: "SWITCH_TO_PERIOD",
            label: `Xem & Chốt Snapshot ${prevMonth}`,
            targetYearMonth: prevMonth,
          },
        ],
      });
    }
  }

  // 2. Kiểm tra kỳ hiện tại có đang chạm hoặc qua ngày Cut-off không (VD: 15/12 là ngày chốt)
  const currentInfo = summaryMap.get(currentYearMonth);
  if (currentInfo?.status !== "LOCKED_SNAPSHOT" && todayIsoDate) {
    const schedule = resolveMonthScheduleDates(currentYearMonth, policy);
    const isCommissionCutoffReached =
      Boolean(schedule.commissionCutoffDate) && todayIsoDate >= schedule.commissionCutoffDate;
    const isSeniorityCutoffReached =
      Boolean(schedule.seniorityCutoffDate) && todayIsoDate >= schedule.seniorityCutoffDate;

    if (isCommissionCutoffReached || isSeniorityCutoffReached) {
      notices.push({
        id: `cutoff-reached-${currentYearMonth}`,
        severity: "info",
        targetYearMonth: currentYearMonth,
        title: `Kỳ ${currentYearMonth} đã đến mốc chốt sổ (Cut-off)`,
        message: `Hôm nay (${formatIsoDateVi(todayIsoDate)}) đã chạm mốc chốt (Hoa hồng: ${formatIsoDateVi(schedule.commissionCutoffDate)}, Thâm niên: ${formatIsoDateVi(schedule.seniorityCutoffDate)}). Khi chốt Snapshot kỳ ${currentYearMonth}, công thức và doanh thu tháng này sẽ được khóa riêng biệt, không bị ảnh hưởng nếu sau này bạn đổi công thức cho tháng khác.`,
        actions: [
          {
            type: "LOCK_SNAPSHOT_CURRENT",
            label: `Chốt Snapshot kỳ ${currentYearMonth}`,
            targetYearMonth: currentYearMonth,
          },
        ],
      });
    }
  }

  return notices;
}