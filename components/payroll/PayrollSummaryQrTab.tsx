"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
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
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import { DEFAULT_PAGE_SIZE, formatVnd } from "@/app/helpers/payroll-rules";
import { Employee, MonthlyPayrollPayoutRecord } from "@/types/hr";
import { PayrollConfirmDialog } from "@/components/payroll-rules/PayrollConfirmDialog";
import { EmployeeQrPayload, EmployeeVietQrDialog } from "./EmployeeVietQrDialog";
import { BackupActionButton } from "./BackupActionButton";

interface PayrollSummaryQrTabProps {
  month: string;
  isLocked: boolean;
  payouts: MonthlyPayrollPayoutRecord[];
  employeesById: Record<string, Employee>;
  needsBackup: boolean;
  submitting: boolean;
  onTogglePaidStatus: (payoutId: string, markPaid: boolean) => Promise<void>;
  onBulkMarkPaid: (payoutIds: string[]) => Promise<void>;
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
  const [page, setPage] = useState<number>(0);

  const [qrTarget, setQrTarget] = useState<EmployeeQrPayload | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: "BULK_PAID"; ids: string[] }
    | { type: "SINGLE_PAID"; record: MonthlyPayrollPayoutRecord; markPaid: boolean }
    | null
  >(null);

  const filtered = payouts.filter((item) => {
    if (statusFilter !== "ALL" && item.paymentStatus !== statusFilter) return false;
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
  const totalGrand = filtered.reduce((s, r) => s + r.totalPayoutAmount, 0);
  const pendingFilteredIds = filtered
    .filter((r) => r.paymentStatus === "PENDING")
    .map((r) => r.id);

  const openQrForRow = (row: MonthlyPayrollPayoutRecord) => {
    const emp = employeesById[row.employeeId];
    setQrTarget({
      employeeCode: row.employeeCode,
      employeeName: row.employeeName,
      bankName: emp?.bankName ?? "",
      bankAccountNumber: emp?.bankAccountNumber ?? "",
      amount: row.totalPayoutAmount,
      month,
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
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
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
              Đối soát tổng tiền, mở mã VietQR chuyển khoản và xác nhận trạng thái thanh toán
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
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f8fafc" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng chi trả (HH + Thâm niên)
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {formatVnd(totalGrand)}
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
              sx={{ minWidth: { sm: 260 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
            />

            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel id="summary-status-filter">Trạng thái chi trả</InputLabel>
              <Select<"ALL" | "PENDING" | "PAID">
                labelId="summary-status-filter"
                label="Trạng thái chi trả"
                value={statusFilter}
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

          {pendingFilteredIds.length > 0 && (
            <Button
              variant="outlined"
              color="success"
              size="small"
              startIcon={<CheckCircleRoundedIcon />}
              disabled={submitting}
              onClick={() => setConfirmAction({ type: "BULK_PAID", ids: pendingFilteredIds })}
            >
              Duyệt đã trả ({pendingFilteredIds.length})
            </Button>
          )}
        </Stack>

        {/* Mobile Cards */}
        <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
          {paged.map((row) => {
            const emp = employeesById[row.employeeId];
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
                    color={row.paymentStatus === "PAID" ? "success" : "warning"}
                    label={row.paymentStatus === "PAID" ? "Đã trả" : "Chờ trả"}
                  />
                </Stack>

                <Stack spacing={0.4} sx={{ my: 1 }}>
                  <Typography variant="caption" color="primary.main">
                    Hoa hồng: <strong>{formatVnd(row.commissionAmount)}</strong>
                  </Typography>
                  <Typography variant="caption" color="success.main">
                    Thâm niên: <strong>{formatVnd(row.seniorityBonusAmount)}</strong>
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Tổng chi trả: {formatVnd(row.totalPayoutAmount)}
                  </Typography>
                </Stack>

                <Divider sx={{ my: 1 }} />
                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<QrCode2RoundedIcon fontSize="small" />}
                    onClick={() => openQrForRow(row)}
                  >
                    Mã QR
                  </Button>
                  <Button
                    size="small"
                    color={row.paymentStatus === "PAID" ? "inherit" : "success"}
                    onClick={() =>
                      setConfirmAction({
                        type: "SINGLE_PAID",
                        record: row,
                        markPaid: row.paymentStatus !== "PAID",
                      })
                    }
                  >
                    {row.paymentStatus === "PAID" ? "Hoàn chờ trả" : "Xác nhận đã trả"}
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
                  Tổng chi trả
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
                    </TableCell>
                    <TableCell align="right">{formatVnd(row.seniorityBonusAmount)}</TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {formatVnd(row.totalPayoutAmount)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        color={row.paymentStatus === "PAID" ? "success" : "warning"}
                        label={row.paymentStatus === "PAID" ? "Đã trả" : "Chờ trả"}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
                        <Tooltip title="Mở mã VietQR">
                          <IconButton size="small" color="primary" onClick={() => openQrForRow(row)}>
                            <QrCode2RoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip
                          title={
                            row.paymentStatus === "PAID"
                              ? "Hoàn về chờ thanh toán"
                              : "Xác nhận đã thanh toán"
                          }
                        >
                          <IconButton
                            size="small"
                            color={row.paymentStatus === "PAID" ? "default" : "success"}
                            onClick={() =>
                              setConfirmAction({
                                type: "SINGLE_PAID",
                                record: row,
                                markPaid: row.paymentStatus !== "PAID",
                              })
                            }
                          >
                            <CheckCircleRoundedIcon fontSize="small" />
                          </IconButton>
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
            ? "Xác nhận thanh toán hàng loạt"
            : "Xác nhận đổi trạng thái chi trả"
        }
        description={
          confirmAction?.type === "BULK_PAID"
            ? `Đánh dấu "Đã thanh toán" cho toàn bộ ${confirmAction.ids.length} nhân viên đang chờ chi trả trong danh sách lọc?`
            : confirmAction?.type === "SINGLE_PAID"
              ? `${confirmAction.markPaid ? "Đánh dấu Đã thanh toán" : "Chuyển về Chờ thanh toán"} cho ${confirmAction.record.employeeName}?`
              : ""
        }
        confirmLabel="Xác nhận thực hiện"
        submitting={submitting}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction) return;
          if (confirmAction.type === "BULK_PAID") {
            await onBulkMarkPaid(confirmAction.ids);
          } else {
            await onTogglePaidStatus(confirmAction.record.id, confirmAction.markPaid);
          }
          setConfirmAction(null);
        }}
      />
    </Stack>
  );
}
