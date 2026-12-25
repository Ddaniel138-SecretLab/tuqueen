"use client";

import { useState } from "react";
import {
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  Typography,
} from "@mui/material";
import CalculateRoundedIcon from "@mui/icons-material/CalculateRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import LockOpenRoundedIcon from "@mui/icons-material/LockOpenRounded";
import DoNotDisturbOnOutlinedIcon from "@mui/icons-material/DoNotDisturbOnOutlined";
import {
  formatIsoDateVi,
  formatYearMonthLabel,
  getCalendarDaysForYearMonth,
  getStandardWorkDaysForMonth,
} from "@/app/helpers/payroll-rules";
import { PayrollMonthlySnapshot } from "@/types/hr";
import { PayrollConfirmDialog } from "@/components/payroll-rules/PayrollConfirmDialog";
import {
  SOFT_CARD_SX,
  SOFT_INPUT_SX,
  SOFT_SELECT_MENU_PROPS,
} from "@/components/common/payrollUiStyles";

interface PayrollPeriodHeaderProps {
  month: string;
  availableMonths: string[];
  snapshot: PayrollMonthlySnapshot | null;
  hasPayouts: boolean;
  submitting: boolean;
  onChangeMonth: (nextMonth: string) => void;
  onGenerateMonth: (syncCurrentRules: boolean) => Promise<void>;
  onToggleLockSnapshot: (lock: boolean) => Promise<void>;
  onToggleSkipMonth: (skip: boolean) => Promise<void>;
}

export function PayrollPeriodHeader({
  month,
  availableMonths,
  snapshot,
  hasPayouts,
  submitting,
  onChangeMonth,
  onGenerateMonth,
  onToggleLockSnapshot,
  onToggleSkipMonth,
}: PayrollPeriodHeaderProps) {
  const [confirmAction, setConfirmAction] = useState<
    | { type: "GENERATE"; sync: boolean }
    | { type: "LOCK"; lock: boolean }
    | { type: "SKIP"; skip: boolean }
    | null
  >(null);

  const isLocked = Boolean(snapshot?.isLocked);
  const isSkipped = Boolean(snapshot?.isSkipped);
  const calendarDays = getCalendarDaysForYearMonth(month);
  const standardWorkDays = getStandardWorkDaysForMonth(month);

  return (
    <>
      <Paper variant="outlined" sx={SOFT_CARD_SX}>
        <Grid container spacing={1.5} sx={{ alignItems: "center" }}>
          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <FormControl fullWidth size="small" sx={SOFT_INPUT_SX}>
              <InputLabel id="payroll-month-select">Kỳ lương (Tháng)</InputLabel>
              <Select<string>
                labelId="payroll-month-select"
                label="Kỳ lương (Tháng)"
                value={month}
                MenuProps={SOFT_SELECT_MENU_PROPS}
                onChange={(e: SelectChangeEvent<string>) => onChangeMonth(e.target.value)}
              >
                {availableMonths.map((m) => (
                  <MenuItem key={m} value={m}>
                    {formatYearMonthLabel(m)} ({m})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 8, md: 9 }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              useFlexGap
              sx={{ justifyContent: { sm: "flex-end" }, flexWrap: "wrap", alignItems: { sm: "center" } }}
            >
              <Button
                variant="contained"
                size="small"
                startIcon={<CalculateRoundedIcon />}
                disabled={submitting || isLocked}
                onClick={() => setConfirmAction({ type: "GENERATE", sync: false })}
              >
                {hasPayouts ? "Tính lại kỳ" : "Khởi tạo bảng kê"}
              </Button>

              {snapshot && !isLocked && (
                <Button
                  variant="outlined"
                  color="info"
                  size="small"
                  startIcon={<SyncRoundedIcon />}
                  disabled={submitting}
                  onClick={() => setConfirmAction({ type: "GENERATE", sync: true })}
                >
                  Đồng bộ khung mới
                </Button>
              )}

              {!isLocked && (
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  startIcon={<DoNotDisturbOnOutlinedIcon />}
                  disabled={submitting}
                  onClick={() => setConfirmAction({ type: "SKIP", skip: !isSkipped })}
                >
                  {isSkipped ? "Hủy bỏ qua" : "Bỏ qua kỳ"}
                </Button>
              )}

              {snapshot && (
                <Button
                  variant="outlined"
                  color={isLocked ? "warning" : "success"}
                  size="small"
                  startIcon={isLocked ? <LockOpenRoundedIcon /> : <LockRoundedIcon />}
                  disabled={submitting}
                  onClick={() => setConfirmAction({ type: "LOCK", lock: !isLocked })}
                >
                  {isLocked ? "Mở khóa kỳ" : "Chốt sổ khóa kỳ"}
                </Button>
              )}
            </Stack>
          </Grid>
        </Grid>

        <Box
          sx={{
            mt: 2,
            p: 1.5,
            borderRadius: 2.5,
            bgcolor: "#f8fafc",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 0.75, mb: 1 }}>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Công chuẩn ${month}: ${standardWorkDays} ngày (${calendarDays} - 4)`}
            />
            {snapshot && (
              <Chip
                size="small"
                color={isLocked ? "error" : isSkipped ? "default" : "success"}
                label={isLocked ? "Đã khóa sổ" : isSkipped ? "Đã bỏ qua kỳ" : "Đang mở kỳ"}
              />
            )}
          </Stack>

          {snapshot ? (
            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
              <Typography variant="caption" color="text.secondary">
                • <strong>Hoa hồng:</strong> Chốt{" "}
                <strong>{formatIsoDateVi(snapshot.commissionCutoffDate)}</strong> — Thanh toán{" "}
                <strong>{formatIsoDateVi(snapshot.commissionPayoutDate)}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                • <strong>Thâm niên:</strong> Cut-off{" "}
                <strong>{formatIsoDateVi(snapshot.seniorityCutoffDate)}</strong> — Thanh toán{" "}
                <strong>{formatIsoDateVi(snapshot.seniorityPayoutDate)}</strong>
              </Typography>
            </Stack>
          ) : (
            <Typography variant="caption" color="text.secondary">
              Chưa khởi tạo bảng kê cho kỳ {month}. Bấm <strong>Khởi tạo bảng kê</strong> để chụp
              chính sách và tính toán cho toàn bộ nhân sự.
            </Typography>
          )}
        </Box>
      </Paper>

      <PayrollConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === "GENERATE"
            ? confirmAction.sync
              ? "Xác nhận đồng bộ lại khung chính sách mới"
              : "Xác nhận tính toán bảng kê tháng"
            : confirmAction?.type === "SKIP"
              ? confirmAction.skip
                ? "Xác nhận bỏ qua kỳ lương"
                : "Hủy bỏ qua kỳ lương"
              : confirmAction?.lock
                ? "Xác nhận chốt sổ khóa kỳ lương"
                : "Xác nhận mở khóa kỳ lương"
        }
        description={
          confirmAction?.type === "GENERATE"
            ? confirmAction.sync
              ? `Hệ thống sẽ ghi đè snapshot kỳ ${month} bằng khung hoa hồng & thâm niên mới nhất hiện tại, sau đó tính lại toàn bộ nhân viên.`
              : `Hệ thống sẽ tính toán bảng kê kỳ ${month} theo snapshot ngày chốt và công chuẩn ${standardWorkDays} ngày.`
            : confirmAction?.type === "SKIP"
              ? confirmAction.skip
                ? `Đánh dấu kỳ ${month} là không phát sinh/bỏ qua để tắt cảnh báo nhắc chốt sổ.`
                : `Mở lại kỳ ${month} về trạng thái bình thường.`
              : confirmAction?.lock
                ? `Sau khi khóa sổ kỳ ${month}, toàn bộ số liệu và snapshot sẽ đóng băng, không thể chỉnh sửa hay import thêm.`
                : `Mở khóa kỳ ${month} sẽ cho phép chỉnh sửa số liệu và tính toán lại.`
        }
        warningText={
          confirmAction?.type === "LOCK" && confirmAction.lock
            ? "Chỉ chốt sổ sau khi đã đối soát xong cả Hoa hồng, Thưởng thâm niên và Tổng chi trả."
            : undefined
        }
        confirmLabel="Xác nhận thực hiện"
        confirmColor={confirmAction?.type === "LOCK" && confirmAction.lock ? "success" : "primary"}
        submitting={submitting}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction) return;
          if (confirmAction.type === "GENERATE") {
            await onGenerateMonth(confirmAction.sync);
          } else if (confirmAction.type === "SKIP") {
            await onToggleSkipMonth(confirmAction.skip);
          } else {
            await onToggleLockSnapshot(confirmAction.lock);
          }
          setConfirmAction(null);
        }}
      />
    </>
  );
}
