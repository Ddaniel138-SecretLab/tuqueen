/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import MonetizationOnRoundedIcon from "@mui/icons-material/MonetizationOnRounded";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import { SEGMENTED_TABS_SX } from "@/components/common/payrollUiStyles";
import { getCurrentYearMonth } from "@/app/helpers/payroll-rules";
import {
  Employee,
  ExcelPayoutImportRow,
  MonthlyRevenueInput,
  PayrollBackupRecord,
  PayrollBackupScope,
  PayrollHistoryResponse,
} from "@/types/hr";
import { PayrollPeriodHeader } from "@/components/payroll/PayrollPeriodHeader";
import { PayrollCommissionTab } from "@/components/payroll/PayrollCommissionTab";
import { PayrollSeniorityTab } from "@/components/payroll/PayrollSeniorityTab";
import { PayrollSummaryQrTab } from "@/components/payroll/PayrollSummaryQrTab";
import { PayrollBackupsTab } from "@/components/payroll/PayrollBackupsTab";

export default function PayrollPage() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [selectedMonth, setSelectedMonth] = useState<string>("");

  const [history, setHistory] = useState<PayrollHistoryResponse | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [calcWarnings, setCalcWarnings] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchAll = useCallback(async (targetMonth: string, signal?: AbortSignal) => {
    if (!targetMonth) return;
    try {
      setErrorMsg(null);
      const [histRes, empRes] = await Promise.all([
        fetch(`/api/payroll-history?month=${encodeURIComponent(targetMonth)}`, {
          cache: "no-store",
          signal,
        }),
        fetch("/api/employees?all=true", { cache: "no-store", signal }),
      ]);

      const histJson = await histRes.json();
      const empJson = await empRes.json();

      if (!histRes.ok) throw new Error(histJson.error || "Lỗi tải dữ liệu bảng lương.");
      if (!empRes.ok) throw new Error(empJson.error || "Lỗi tải danh sách nhân viên.");

      setHistory(histJson as PayrollHistoryResponse);
      setEmployees((empJson.employees ?? []) as Employee[]);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setErrorMsg(err instanceof Error ? err.message : "Đã xảy ra lỗi tải dữ liệu.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!selectedMonth) {
      setSelectedMonth(getCurrentYearMonth());
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setCalcWarnings([]);
    void fetchAll(selectedMonth, controller.signal);
    return () => controller.abort();
  }, [fetchAll, selectedMonth]);

  const employeesById = useMemo(() => {
    const map: Record<string, Employee> = {};
    for (const emp of employees) {
      map[emp.id] = emp;
    }
    return map;
  }, [employees]);

  const branches = useMemo(() => {
    const set = new Set<string>();
    for (const emp of employees) {
      const b = emp.branch?.trim();
      if (b) set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [employees]);

  const monthBackups = useMemo(() => history?.backups ?? [], [history?.backups]);

  // Kiểm tra dữ liệu kỳ có thay đổi mới hơn bản sao lưu gần nhất hay không
  const needsBackup = useMemo(() => {
    if (!history || history.payouts.length === 0) return false;
    if (monthBackups.length === 0) return true;

    const latestBackupTime = Math.max(
      ...monthBackups.map((b) => new Date(b.createdAt).getTime() || 0)
    );
    const latestPayoutTime = Math.max(
      history.snapshot?.updatedAt ? new Date(history.snapshot.updatedAt).getTime() : 0,
      ...history.payouts.map((p) => (p.updatedAt ? new Date(p.updatedAt).getTime() : 0))
    );
    return latestPayoutTime > latestBackupTime;
  }, [history, monthBackups]);

  const runMutation = async (fn: () => Promise<void>, successMessage: string) => {
    if (submitting) return;
    try {
      setSubmitting(true);
      setErrorMsg(null);
      await fn();
      await fetchAll(selectedMonth);
      setToastMsg(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Thao tác thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const postHistoryAction = async (
    payload: Record<string, unknown>,
    successMessage: string
  ) => {
    await runMutation(async () => {
      const res = await fetch("/api/payroll-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lỗi cập nhật bảng kê tháng.");
      if (Array.isArray(json.warnings)) {
        setCalcWarnings(json.warnings.map(String));
      }
    }, successMessage);
  };

  const handleCreateBackup = async (scope: PayrollBackupScope) => {
    const scopeLabel =
      scope === "COMMISSION"
        ? "Hoa hồng"
        : scope === "SENIORITY"
          ? "Thâm niên"
          : "Tổng bảng lương";
    await postHistoryAction(
      { action: "CREATE_BACKUP", scope },
      `Đã tạo bản sao lưu ${scopeLabel} cho kỳ ${selectedMonth}.`
    );
  };

  const handleRollbackBackup = async (backup: PayrollBackupRecord) => {
    await postHistoryAction(
      { action: "ROLLBACK_BACKUP", backupId: backup.id },
      `Đã khôi phục dữ liệu về mốc "${backup.label}".`
    );
  };

  const isLocked = Boolean(history?.snapshot?.isLocked);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ mb: 2.5, justifyContent: "space-between", alignItems: { sm: "center" } }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>
            Tính Lương &amp; VietQR Theo Kỳ
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tính hoa hồng theo công &amp; chức vụ, thưởng thâm niên, tổng hợp chi trả và tạo mã VietQR
          </Typography>
        </Box>

        <Button
          component={Link}
          href="/payroll-rules"
          variant="outlined"
          size="small"
          startIcon={<TuneRoundedIcon />}
          sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}
        >
          Khung chính sách
        </Button>
      </Stack>

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }} onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      )}

      {calcWarnings.length > 0 && (
        <Alert
          severity="warning"
          sx={{ mb: 2, borderRadius: 2.5 }}
          onClose={() => setCalcWarnings([])}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
            Cảnh báo dữ liệu tính lương ({calcWarnings.length})
          </Typography>
          {calcWarnings.slice(0, 6).map((w, idx) => (
            <Typography key={idx} variant="caption" sx={{ display: "block" }}>
              • {w}
            </Typography>
          ))}
          {calcWarnings.length > 6 && (
            <Typography variant="caption" color="text.secondary">
              ... và {calcWarnings.length - 6} cảnh báo khác.
            </Typography>
          )}
        </Alert>
      )}

      {history?.previousMonthAlert &&
        selectedMonth !== history.previousMonthAlert.month && (
          <Alert
            severity="warning"
            sx={{ mb: 2, borderRadius: 2.5 }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => setSelectedMonth(history.previousMonthAlert!.month)}
              >
                Mở kỳ {history.previousMonthAlert.month}
              </Button>
            }
          >
            Kỳ trước (<strong>{history.previousMonthAlert.month}</strong>){" "}
            {history.previousMonthAlert.status === "NOT_CREATED"
              ? "chưa được khởi tạo bảng kê."
              : "đã tính nhưng chưa chốt sổ khóa kỳ."}
          </Alert>
        )}

      {loading || !history ? (
        <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
          <CircularProgress />
        </Box>
      ) : (
        <Stack spacing={2.5}>
          <PayrollPeriodHeader
            month={selectedMonth}
            availableMonths={history.availableMonths}
            snapshot={history.snapshot}
            hasPayouts={history.payouts.length > 0}
            submitting={submitting}
            onChangeMonth={(m) => setSelectedMonth(m)}
            onGenerateMonth={(syncCurrentRules) =>
              postHistoryAction(
                { action: "GENERATE_MONTH", syncCurrentRules },
                syncCurrentRules
                  ? `Đã đồng bộ chính sách mới và tính lại kỳ ${selectedMonth}.`
                  : `Đã tính toán bảng kê kỳ ${selectedMonth}.`
              )
            }
            onToggleLockSnapshot={(lock) =>
              postHistoryAction(
                { action: lock ? "LOCK_SNAPSHOT" : "UNLOCK_SNAPSHOT" },
                lock ? `Đã chốt sổ khóa kỳ ${selectedMonth}.` : `Đã mở khóa kỳ ${selectedMonth}.`
              )
            }
            onToggleSkipMonth={(skip) =>
              postHistoryAction(
                { action: skip ? "SKIP_MONTH" : "UNSKIP_MONTH" },
                skip ? `Đã đánh dấu bỏ qua kỳ ${selectedMonth}.` : `Đã hủy bỏ qua kỳ ${selectedMonth}.`
              )
            }
          />

          <Box>
            <Tabs
              value={activeTab}
              onChange={(_, val: number) => setActiveTab(val)}
              variant="scrollable"
              scrollButtons="auto"
              sx={SEGMENTED_TABS_SX}
            >
              <Tab
                icon={<MonetizationOnRoundedIcon fontSize="small" />}
                iconPosition="start"
                label="1. Tính hoa hồng"
              />
              <Tab
                icon={<WorkspacePremiumRoundedIcon fontSize="small" />}
                iconPosition="start"
                label="2. Thưởng thâm niên"
              />
              <Tab
                icon={<QrCode2RoundedIcon fontSize="small" />}
                iconPosition="start"
                label="3. Tổng hợp & VietQR"
              />
              <Tab
                icon={<HistoryRoundedIcon fontSize="small" />}
                iconPosition="start"
                label={`4. Backup & Rollback (${monthBackups.length})`}
              />
            </Tabs>
          </Box>

          {activeTab === 0 && (
            <PayrollCommissionTab
              key={`comm-${selectedMonth}-${history.snapshot?.updatedAt ?? ""}`}
              month={selectedMonth}
              isLocked={isLocked}
              payouts={history.payouts}
              branches={branches}
              revenuesSnapshot={history.snapshot?.revenuesSnapshot ?? null}
              needsBackup={needsBackup}
              submitting={submitting}
              onImportExcelRows={(rows: ExcelPayoutImportRow[]) =>
                postHistoryAction(
                  { action: "IMPORT_EXCEL_METRICS", rows },
                  `Đã import doanh thu & ngày công kỳ ${selectedMonth}.`
                )
              }
              onSaveRevenues={(revenues: MonthlyRevenueInput) =>
                postHistoryAction(
                  { action: "SAVE_REVENUES", revenues },
                  `Đã lưu doanh thu và tính lại hoa hồng kỳ ${selectedMonth}.`
                )
              }
              onUpdateSinglePayout={(params) =>
                postHistoryAction(
                  { action: "UPDATE_SINGLE_PAYOUT", ...params },
                  "Đã cập nhật doanh thu và ngày công nhân viên."
                )
              }
              onCreateBackup={handleCreateBackup}
              onOpenRollbackTab={() => setActiveTab(3)}
            />
          )}

          {activeTab === 1 && (
            <PayrollSeniorityTab
              month={selectedMonth}
              isLocked={isLocked}
              payouts={history.payouts}
              employeesById={employeesById}
              needsBackup={needsBackup}
              submitting={submitting}
              onRecalculatePeriod={() =>
                postHistoryAction(
                  { action: "GENERATE_MONTH", syncCurrentRules: false },
                  `Đã cập nhật thưởng thâm niên kỳ ${selectedMonth}.`
                )
              }
              onCreateBackup={handleCreateBackup}
              onOpenRollbackTab={() => setActiveTab(3)}
            />
          )}

          {activeTab === 2 && (
            <PayrollSummaryQrTab
              month={selectedMonth}
              isLocked={isLocked}
              payouts={history.payouts}
              employeesById={employeesById}
              needsBackup={needsBackup}
              submitting={submitting}
              onTogglePaidStatus={(payoutId, markPaid, targets) =>
                postHistoryAction(
                  { action: markPaid ? "MARK_PAID" : "REVERT_PENDING", payoutId, targets },
                  markPaid ? "Đã xác nhận thanh toán." : "Đã hoàn về trạng thái chờ trả."
                )
              }
              onBulkMarkPaid={(payoutIds, targets) =>
                postHistoryAction(
                  { action: "MARK_BULK_PAID", payoutIds, targets },
                  `Đã duyệt thanh toán cho ${payoutIds.length} nhân viên.`
                )
              }
              onCreateBackup={handleCreateBackup}
              onOpenRollbackTab={() => setActiveTab(3)}
            />
          )}

          {activeTab === 3 && (
            <PayrollBackupsTab
              month={selectedMonth}
              isLocked={isLocked}
              backups={monthBackups}
              needsBackup={needsBackup}
              submitting={submitting}
              onCreateBackup={handleCreateBackup}
              onRollbackBackup={handleRollbackBackup}
            />
          )}
        </Stack>
      )}

      <Snackbar
        open={Boolean(toastMsg)}
        autoHideDuration={3500}
        onClose={() => setToastMsg(null)}
        message={toastMsg}
      />
    </Container>
  );
}
