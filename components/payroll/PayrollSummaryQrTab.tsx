"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import {
  SOFT_CARD_SX,
  SOFT_INPUT_SX,
  SOFT_SELECT_MENU_PROPS,
} from "@/components/common/payrollUiStyles";
import { DEFAULT_PAGE_SIZE, formatVnd } from "@/app/helpers/payroll-rules";
import { Employee, MonthlyPayrollPayoutRecord } from "@/types/hr";
import { PayrollConfirmDialog } from "@/components/payroll-rules/PayrollConfirmDialog";
import { EmployeeQrPayload, EmployeeVietQrDialog } from "./EmployeeVietQrDialog";
import { BackupActionButton } from "./BackupActionButton";

export type PayoutTargetColumn = "COMMISSION" | "SENIORITY";

interface PayrollSummaryQrTabProps {
  month: string;
  isLocked: boolean;
  payouts: MonthlyPayrollPayoutRecord[];
  employeesById: Record<string, Employee>;
  needsBackup: boolean;
  submitting: boolean;
  onTogglePaidStatus: (
    payoutId: string,
    markPaid: boolean,
    targets: PayoutTargetColumn[]
  ) => Promise<void>;
  onBulkMarkPaid: (payoutIds: string[], targets: PayoutTargetColumn[]) => Promise<void>;
  onCreateBackup: (scope: "FULL_PAYOUT") => Promise<void>;
  onOpenRollbackTab: () => void;
}

export function PayrollSummaryQrTab({
  month,
  isLocked,
  payouts,
  employeesById,
  needsBackup,
  submitting,
  onTogglePaidStatus,
  onBulkMarkPaid,
  onCreateBackup,
  onOpenRollbackTab,
}: PayrollSummaryQrTabProps) {
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "PAID">("ALL");
  const [payCommission, setPayCommission] = useState<boolean>(true);
  const [paySeniority, setPaySeniority] = useState<boolean>(true);
  const [page, setPage] = useState<number>(0);

  const [qrTarget, setQrTarget] = useState<EmployeeQrPayload | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: "BULK_PAID"; ids: string[] }
    | { type: "SINGLE_PAID"; record: MonthlyPayrollPayoutRecord; markPaid: boolean }
    | null
  >(null);

  const selectedTargets: PayoutTargetColumn[] = [
    ...(payCommission ? (["COMMISSION"] as const) : []),
    ...(paySeniority ? (["SENIORITY"] as const) : []),
  ];

  const getRowSelectedAmount = (row: MonthlyPayrollPayoutRecord) =>
    (payCommission ? row.commissionAmount : 0) + (paySeniority ? row.seniorityBonusAmount : 0);

  const isRowSelectedPaid = (row: MonthlyPayrollPayoutRecord) => {
    if (selectedTargets.length === 0) return false;
    const commPaid = (row.commissionPaymentStatus ?? row.paymentStatus) === "PAID";
    const senPaid = (row.seniorityPaymentStatus ?? row.paymentStatus) === "PAID";
    if (payCommission && paySeniority) return commPaid && senPaid;
    return payCommission ? commPaid : senPaid;
  };

  const filtered = payouts.filter((item) => {
    const rowPaid = isRowSelectedPaid(item);
    if (statusFilter === "PAID" && !rowPaid) return false;
    if (statusFilter === "PENDING" && rowPaid) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.employeeCode.toLowerCase().includes(q) ||
      item.employeeName.toLowerCase().includes(q) ||
      item.position.toLowerCase().includes(q)
    );
  });

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE) - 1));
  const paged = filtered.slice(
    safePage * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
  );

  const totalCommission = filtered.reduce((s, r) => s + r.commissionAmount, 0);
  const totalSeniority = filtered.reduce((s, r) => s + r.seniorityBonusAmount, 0);
  const totalSelected = filtered.reduce((s, r) => s + getRowSelectedAmount(r), 0);
  const pendingFilteredIds = filtered
    .filter((r) => !isRowSelectedPaid(r) && getRowSelectedAmount(r) > 0)
    .map((r) => r.id);

  const selectedLabel =
    payCommission && paySeniority
      ? "Hoa hồng + Thâm niên"
      : payCommission
        ? "Hoa hồng"
        : paySeniority
          ? "Thưởng thâm niên"
          : "Chưa chọn khoản nào";

  const openQrForRow = (row: MonthlyPayrollPayoutRecord) => {
    const emp = employeesById[row.employeeId];
    const notePrefix =
      payCommission && paySeniority
        ? "LUONG"
        : payCommission
          ? "HOA HONG"
          : "THAM NIEN";
    setQrTarget({
      employeeCode: row.employeeCode,
      employeeName: row.employeeName,
      bankName: emp?.bankName ?? "",
      bankAccountNumber: emp?.bankAccountNumber ?? "",
      amount: getRowSelectedAmount(row),
      month,
      notePrefix,
    });
  };

  if (payouts.length === 0) {
    return (
      <Alert severity="info" sx={{ borderRadius: 3 }}>
        Chưa có dữ liệu bảng kê kỳ {month}. Hãy bấm <strong>Khởi tạo bảng kê</strong> ở thanh trên để
        tổng hợp chi trả và tạo mã VietQR.
      </Alert>
    );
  }

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={SOFT_CARD_SX}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.25}
          sx={{ justifyContent: "space-between", alignItems: { md: "center" }, mb: 2 }}
        >
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Tổng Hợp Chi Trả &amp; Mã VietQR Từng Nhân Viên
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Tích chọn cột cần thanh toán đợt này (Hoa hồng / Thâm niên) để tạo đúng số tiền VietQR
            </Typography>
          </Box>

          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: "wrap", alignItems: "center" }}
          >
            <BackupActionButton
              label="Sao lưu Bảng lương"
              needsBackup={needsBackup}
              disabled={submitting}
              onClick={() => void onCreateBackup("FULL_PAYOUT")}
            />
            <Button
              variant="outlined"
              color="warning"
              size="small"
              startIcon={<RestoreRoundedIcon />}
              disabled={submitting || isLocked}
              onClick={onOpenRollbackTab}
            >
              Rollback
            </Button>
          </Stack>
        </Stack>

        {/* Chọn cột chi trả cho đợt thanh toán */}
        <Box
          sx={{
            p: 1.5,
            mb: 2,
            borderRadius: 2.5,
            bgcolor: "#f8fafc",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            useFlexGap
            sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", flexWrap: "wrap" }}
          >
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                Chọn cột chi trả &amp; tạo QR:
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={payCommission}
                    onChange={(e) => setPayCommission(e.target.checked)}
                  />
                }
                label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Hoa hồng</Typography>}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    color="success"
                    checked={paySeniority}
                    onChange={(e) => setPaySeniority(e.target.checked)}
                  />
                }
                label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Thưởng thâm niên</Typography>}
              />
            </Stack>

            <Chip size="small" color="primary" variant="outlined" label={`Đang chọn: ${selectedLabel}`} />
          </Stack>
        </Box>

        <Grid container spacing={1.5} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#eff6ff" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng hoa hồng ({filtered.length} NV)
              </Typography>
              <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 700 }}>
                {formatVnd(totalCommission)}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f0fdf4" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng thưởng thâm niên
              </Typography>
              <Typography variant="subtitle1" color="success.main" sx={{ fontWeight: 700 }}>
                {formatVnd(totalSeniority)}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f8fafc", border: "1px solid", borderColor: "divider" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng chi trả ({selectedLabel})
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {formatVnd(totalSelected)}
              </Typography>
            </Box>
          </Grid>
        </Grid>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ mb: 2, justifyContent: "space-between", alignItems: { sm: "center" } }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ flex: 1 }}>
            <TextField
              size="small"
              placeholder="Tìm mã NV, họ tên, chức vụ..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              sx={{ ...SOFT_INPUT_SX, minWidth: { sm: 280 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Xóa tìm kiếm"
                        onClick={() => {
                          setSearch("");
                          setPage(0);
                        }}
                      >
                        <CloseRoundedIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined,
                },
              }}
            />

            <FormControl size="small" sx={{ ...SOFT_INPUT_SX, minWidth: 190 }}>
              <InputLabel id="summary-status-filter">Trạng thái ({selectedLabel})</InputLabel>
              <Select<"ALL" | "PENDING" | "PAID">
                labelId="summary-status-filter"
                label={`Trạng thái (${selectedLabel})`}
                value={statusFilter}
                MenuProps={SOFT_SELECT_MENU_PROPS}
                onChange={(e: SelectChangeEvent<"ALL" | "PENDING" | "PAID">) => {
                  setStatusFilter(e.target.value as "ALL" | "PENDING" | "PAID");
                  setPage(0);
                }}
              >
                <MenuItem value="ALL">Tất cả ({payouts.length})</MenuItem>
                <MenuItem value="PENDING">Chờ thanh toán</MenuItem>
                <MenuItem value="PAID">Đã thanh toán</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          {pendingFilteredIds.length > 0 && selectedTargets.length > 0 && (
            <Button
              variant="outlined"
              color="success"
              size="small"
              startIcon={<CheckCircleRoundedIcon />}
              disabled={submitting}
              onClick={() => setConfirmAction({ type: "BULK_PAID", ids: pendingFilteredIds })}
            >
              Duyệt đã trả {selectedLabel} ({pendingFilteredIds.length})
            </Button>
          )}
        </Stack>

        {/* Mobile Cards */}
        <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
          {paged.map((row) => {
            const emp = employeesById[row.employeeId];
            const commPaid = (row.commissionPaymentStatus ?? row.paymentStatus) === "PAID";
            const senPaid = (row.seniorityPaymentStatus ?? row.paymentStatus) === "PAID";
            const rowPaid = isRowSelectedPaid(row);
            const selectedAmount = getRowSelectedAmount(row);
            return (
              <Box
                key={row.id}
                sx={{ p: 1.75, borderRadius: 2.5, border: "1px solid", borderColor: "divider" }}
              >
                <Stack
                  direction="row"
                  sx={{ justifyContent: "space-between", alignItems: "flex-start", mb: 0.75 }}
                >
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {row.employeeName} ({row.employeeCode})
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {emp?.bankName ? `${emp.bankName} • ${emp.bankAccountNumber}` : "Chưa có STK"}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={rowPaid ? "success" : "warning"}
                    label={rowPaid ? "Đã trả" : "Chờ trả"}
                  />
                </Stack>

                <Stack spacing={0.4} sx={{ my: 1 }}>
                  <Typography variant="caption" color="primary.main">
                    Hoa hồng: <strong>{formatVnd(row.commissionAmount)}</strong> ({commPaid ? "Đã trả" : "Chờ trả"})
                  </Typography>
                  <Typography variant="caption" color="success.main">
                    Thâm niên: <strong>{formatVnd(row.seniorityBonusAmount)}</strong> ({senPaid ? "Đã trả" : "Chờ trả"})
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Đợt này ({selectedLabel}): {formatVnd(selectedAmount)}
                  </Typography>
                </Stack>

                <Divider sx={{ my: 1 }} />
                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={selectedTargets.length === 0 || selectedAmount <= 0}
                    startIcon={<QrCode2RoundedIcon fontSize="small" />}
                    onClick={() => openQrForRow(row)}
                  >
                    Mã QR
                  </Button>
                  <Button
                    size="small"
                    disabled={selectedTargets.length === 0}
                    color={rowPaid ? "inherit" : "success"}
                    onClick={() =>
                      setConfirmAction({
                        type: "SINGLE_PAID",
                        record: row,
                        markPaid: !rowPaid,
                      })
                    }
                  >
                    {rowPaid ? "Hoàn chờ trả" : "Xác nhận đã trả"}
                  </Button>
                </Stack>
              </Box>
            );
          })}
        </Stack>

        {/* Desktop Table */}
        <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "grey.50" }}>
                <TableCell sx={{ fontWeight: 700 }}>Mã NV</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Nhân viên</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Ngân hàng / STK</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Hoa hồng
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Thâm niên
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Chi trả đợt này
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">
                  Trạng thái
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Thao tác
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paged.map((row) => {
                const emp = employeesById[row.employeeId];
                const commPaid = (row.commissionPaymentStatus ?? row.paymentStatus) === "PAID";
                const senPaid = (row.seniorityPaymentStatus ?? row.paymentStatus) === "PAID";
                const rowPaid = isRowSelectedPaid(row);
                const selectedAmount = getRowSelectedAmount(row);
                return (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.employeeCode}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {row.employeeName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.position}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {emp?.bankName
                          ? `${emp.bankName} — ${emp.bankAccountNumber}`
                          : "Chưa cập nhật"}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip
                        title={row.commissionExplanation || "Chưa có diễn giải công thức"}
                        arrow
                        placement="top"
                      >
                        <Box
                          component="span"
                          sx={{
                            cursor: "help",
                            borderBottom: "1px dashed",
                            borderColor: "primary.main",
                          }}
                        >
                          {formatVnd(row.commissionAmount)}
                        </Box>
                      </Tooltip>
                      <Typography
                        variant="caption"
                        color={commPaid ? "success.main" : "text.secondary"}
                        sx={{ display: "block", fontSize: "0.7rem" }}
                      >
                        {commPaid ? "Đã trả" : "Chờ trả"}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2">{formatVnd(row.seniorityBonusAmount)}</Typography>
                      <Typography
                        variant="caption"
                        color={senPaid ? "success.main" : "text.secondary"}
                        sx={{ display: "block", fontSize: "0.7rem" }}
                      >
                        {senPaid ? "Đã trả" : "Chờ trả"}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                        {formatVnd(selectedAmount)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        color={rowPaid ? "success" : "warning"}
                        label={rowPaid ? "Đã trả" : "Chờ trả"}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
                        <Tooltip title="Mở mã VietQR theo cột đã chọn">
                          <span>
                            <IconButton
                              size="small"
                              color="primary"
                              disabled={selectedTargets.length === 0 || selectedAmount <= 0}
                              onClick={() => openQrForRow(row)}
                            >
                              <QrCode2RoundedIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip
                          title={
                            rowPaid
                              ? `Hoàn về chờ thanh toán (${selectedLabel})`
                              : `Xác nhận đã thanh toán (${selectedLabel})`
                          }
                        >
                          <span>
                            <IconButton
                              size="small"
                              disabled={selectedTargets.length === 0}
                              color={rowPaid ? "default" : "success"}
                              onClick={() =>
                                setConfirmAction({
                                  type: "SINGLE_PAID",
                                  record: row,
                                  markPaid: !rowPaid,
                                })
                              }
                            >
                              <CheckCircleRoundedIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={filtered.length}
          page={safePage}
          rowsPerPage={DEFAULT_PAGE_SIZE}
          rowsPerPageOptions={[DEFAULT_PAGE_SIZE]}
          onPageChange={(_, p) => setPage(p)}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count}`}
        />
      </Paper>

      <EmployeeVietQrDialog target={qrTarget} onClose={() => setQrTarget(null)} />

      <PayrollConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === "BULK_PAID"
            ? `Xác nhận thanh toán hàng loạt (${selectedLabel})`
            : `Xác nhận đổi trạng thái (${selectedLabel})`
        }
        description={
          confirmAction?.type === "BULK_PAID"
            ? `Đánh dấu "Đã thanh toán" phần ${selectedLabel} cho ${confirmAction.ids.length} nhân viên?`
            : confirmAction?.type === "SINGLE_PAID"
              ? `${confirmAction.markPaid ? "Đánh dấu Đã thanh toán" : "Chuyển về Chờ thanh toán"} phần ${selectedLabel} cho ${confirmAction.record.employeeName}?`
              : ""
        }
        confirmLabel="Xác nhận thực hiện"
        submitting={submitting}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction || selectedTargets.length === 0) return;
          if (confirmAction.type === "BULK_PAID") {
            await onBulkMarkPaid(confirmAction.ids, selectedTargets);
          } else {
            await onTogglePaidStatus(
              confirmAction.record.id,
              confirmAction.markPaid,
              selectedTargets
            );
          }
          setConfirmAction(null);
        }}
      />
    </Stack>
  );
}
