"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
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
  useMediaQuery,
  useTheme,
} from "@mui/material";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import {
  SOFT_CARD_SX,
  SOFT_INPUT_SX,
} from "@/components/common/payrollUiStyles";
import {
  DEFAULT_PAGE_SIZE,
  formatVnd,
  getCalendarDaysForYearMonth,
  getStandardWorkDaysForMonth,
} from "@/app/helpers/payroll-rules";
import {
  COMMISSION_REVENUE_SOURCE_OPTIONS,
  MAX_VALID_WORK_DAYS,
} from "@/app/helpers/commission/constants";
import {
  resolveBranchRevenue,
  resolveCompanyTotalRevenue,
} from "@/app/helpers/commission/revenue-source";
import {
  CommissionRevenueSource,
  ExcelPayoutImportRow,
  MonthlyPayrollPayoutRecord,
  MonthlyRevenueInput,
} from "@/types/hr";
import { PayrollConfirmDialog } from "@/components/payroll-rules/PayrollConfirmDialog";
import { ExcelWorkdaysImportDialog } from "@/components/payroll-history/ExcelWorkdaysImportDialog";
import { BackupActionButton } from "./BackupActionButton";
import { BranchRevenueDialog } from "./BranchRevenueDialog";

interface PayrollCommissionTabProps {
  month: string;
  isLocked: boolean;
  payouts: MonthlyPayrollPayoutRecord[];
  branches: string[];
  revenuesSnapshot: MonthlyRevenueInput | null;
  needsBackup: boolean;
  submitting: boolean;
  onImportExcelRows: (rows: ExcelPayoutImportRow[]) => Promise<void>;
  onSaveRevenues: (revenues: MonthlyRevenueInput) => Promise<void>;
  onUpdateSinglePayout: (params: {
    payoutId: string;
    revenueAmount: number;
    workDays: number;
    paymentNote: string;
  }) => Promise<void>;
  onCreateBackup: (scope: "COMMISSION") => Promise<void>;
  onOpenRollbackTab: () => void;
}

function getSourceShortLabel(source: CommissionRevenueSource | undefined): string {
  if (!source) return "Chưa gắn";
  return (
    COMMISSION_REVENUE_SOURCE_OPTIONS.find((opt) => opt.value === source)?.shortLabel ??
    source
  );
}

export function PayrollCommissionTab({
  month,
  isLocked,
  payouts,
  branches,
  revenuesSnapshot,
  needsBackup,
  submitting,
  onImportExcelRows,
  onSaveRevenues,
  onUpdateSinglePayout,
  onCreateBackup,
  onOpenRollbackTab,
}: PayrollCommissionTabProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const [excelOpen, setExcelOpen] = useState<boolean>(false);
  const [revenueDialogOpen, setRevenueDialogOpen] = useState<boolean>(false);

  const [editTarget, setEditTarget] = useState<MonthlyPayrollPayoutRecord | null>(null);
  const [editRevenueInput, setEditRevenueInput] = useState<string>("0");
  const [editWorkDaysInput, setEditWorkDaysInput] = useState<string>("0");
  const [editNote, setEditNote] = useState<string>("");
  const [editConfirmOpen, setEditConfirmOpen] = useState<boolean>(false);

  const calendarDays = getCalendarDaysForYearMonth(month);
  const standardWorkDays = getStandardWorkDaysForMonth(month);
  const editRevenue = Math.max(0, Math.round(Number(editRevenueInput || 0)));
  const parsedEditWork = Number(editWorkDaysInput || 0);
  const editWorkDays = Number.isFinite(parsedEditWork)
    ? Math.min(MAX_VALID_WORK_DAYS, Math.max(0, parsedEditWork))
    : 0;

  const filtered = payouts.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.employeeCode.toLowerCase().includes(q) ||
      item.employeeName.toLowerCase().includes(q) ||
      item.position.toLowerCase().includes(q) ||
      (item.branch ?? "").toLowerCase().includes(q)
    );
  });

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE) - 1));
  const paged = filtered.slice(
    safePage * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
  );

  const totalIndividualRevenue = filtered.reduce((s, r) => s + r.revenueAmount, 0);
  const totalCompanyOrBranchRevenue = revenuesSnapshot
    ? resolveCompanyTotalRevenue(revenuesSnapshot)
    : 0;
  const totalCommission = filtered.reduce((s, r) => s + r.commissionAmount, 0);

  const openEditDialog = (record: MonthlyPayrollPayoutRecord) => {
    setEditTarget(record);
    setEditRevenueInput(String(record.revenueAmount));
    setEditWorkDaysInput(String(record.workDays));
    setEditNote(record.paymentNote ?? "");
  };

  if (payouts.length === 0) {
    return (
      <Alert severity="info" sx={{ borderRadius: 3 }}>
        Chưa có dữ liệu bảng kê kỳ {month}. Hãy bấm <strong>Khởi tạo bảng kê</strong> ở thanh trên để
        bắt đầu bước nhập công &amp; tính hoa hồng.
      </Alert>
    );
  }

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={SOFT_CARD_SX}>
        <Stack spacing={1.75} sx={{ mb: 2 }}>
          <Stack
            direction={{ xs: "column", lg: "row" }}
            spacing={1.5}
            useFlexGap
            sx={{ justifyContent: "space-between", alignItems: { lg: "center" } }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Tính Hoa Hồng Theo Ngày Công &amp; Chức Vụ
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Bước 1: Nhập doanh thu CN/CT hoặc Import Excel • Bước 2: Rà soát số liệu • Bước 3:
                Sao lưu trước khi chốt
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ flexWrap: "wrap", alignItems: "center" }}
            >
              <Button
                variant="outlined"
                size="small"
                startIcon={<StorefrontRoundedIcon />}
                disabled={submitting || isLocked}
                onClick={() => setRevenueDialogOpen(true)}
              >
                Doanh thu CN/CT
              </Button>
              <Button
                variant="contained"
                size="small"
                startIcon={<UploadFileRoundedIcon />}
                disabled={submitting || isLocked}
                onClick={() => setExcelOpen(true)}
              >
                Import Excel công &amp; DT
              </Button>
              <BackupActionButton
                label="Sao lưu Hoa hồng"
                needsBackup={needsBackup}
                disabled={submitting}
                onClick={() => void onCreateBackup("COMMISSION")}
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

          {branches.length > 0 && (
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{
                p: 1.25,
                borderRadius: 2.5,
                bgcolor: "#f8fafc",
                border: "1px solid",
                borderColor: "divider",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                Doanh thu CN kỳ {month}:
              </Typography>
              {branches.map((branch) => {
                const val = revenuesSnapshot ? resolveBranchRevenue(branch, revenuesSnapshot) : 0;
                return (
                  <Chip
                    key={branch}
                    size="small"
                    variant="outlined"
                    color={val > 0 ? "success" : "default"}
                    label={`${branch}: ${formatVnd(val)}`}
                  />
                );
              })}
            </Stack>
          )}
        </Stack>

        <Grid container spacing={1.5} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f8fafc" }}>
              <Typography variant="caption" color="text.secondary">
                Nhân sự đang lọc
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {filtered.length} nhân viên
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f0fdf4" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng DT CN/CT {totalIndividualRevenue > 0 ? "(+ Cá nhân)" : ""}
              </Typography>
              <Typography variant="subtitle1" color="success.main" sx={{ fontWeight: 700 }}>
                {formatVnd(totalCompanyOrBranchRevenue + totalIndividualRevenue)}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#eff6ff" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng tiền hoa hồng
              </Typography>
              <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 700 }}>
                {formatVnd(totalCommission)}
              </Typography>
            </Box>
          </Grid>
        </Grid>

        <TextField
          fullWidth
          size="small"
          placeholder="Tìm mã NV, họ tên, chức vụ, chi nhánh..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          sx={{ ...SOFT_INPUT_SX, mb: 2, maxWidth: { sm: 380 } }}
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

        {/* Mobile Cards */}
        <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
          {paged.map((row) => (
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
                    {row.position} • {row.branch || "Chưa gắn CN"}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${row.workDays}/${row.standardWorkDaysSnapshot} công`}
                />
              </Stack>

              <Stack spacing={0.4} sx={{ my: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Nguồn HH:{" "}
                  <strong>{getSourceShortLabel(row.appliedCommissionRule?.revenueSource)}</strong>
                  {row.revenueAmount > 0 ? ` • DT cá nhân: ${formatVnd(row.revenueAmount)}` : ""}
                </Typography>
                <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                  Hoa hồng: {formatVnd(row.commissionAmount)}
                </Typography>
                {row.commissionExplanation && (
                  <Typography variant="caption" color="text.secondary">
                    Công thức: {row.commissionExplanation}
                  </Typography>
                )}
              </Stack>

              {!isLocked && (
                <>
                  <Divider sx={{ my: 1 }} />
                  <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
                    <Button
                      size="small"
                      startIcon={<EditRoundedIcon fontSize="small" />}
                      onClick={() => openEditDialog(row)}
                    >
                      Sửa công &amp; DT
                    </Button>
                  </Stack>
                </>
              )}
            </Box>
          ))}
        </Stack>

        {/* Desktop Table */}
        <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "grey.50" }}>
                <TableCell sx={{ fontWeight: 700 }}>Mã NV</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Nhân viên</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Chi nhánh</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Chức vụ &amp; Nguồn HH</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  DT cá nhân
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Ngày công
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Hoa hồng
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Thao tác
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paged.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{row.employeeCode}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {row.employeeName}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={row.branch || "Chưa gắn CN"}
                      color={row.branch ? "default" : "warning"}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{row.position}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {getSourceShortLabel(row.appliedCommissionRule?.revenueSource)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">{formatVnd(row.revenueAmount)}</TableCell>
                  <TableCell align="right">
                    {row.workDays}/{row.standardWorkDaysSnapshot}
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
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 0.5,
                          cursor: "help",
                          borderBottom: "1px dashed",
                          borderColor: "primary.main",
                        }}
                      >
                        <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                          {formatVnd(row.commissionAmount)}
                        </Typography>
                        <InfoOutlinedIcon
                          sx={{ fontSize: 15, color: "primary.main", opacity: 0.8 }}
                        />
                      </Box>
                    </Tooltip>
                  </TableCell>
                  <TableCell align="right">
                    {!isLocked ? (
                      <Tooltip title="Sửa doanh thu & ngày công">
                        <IconButton size="small" onClick={() => openEditDialog(row)}>
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    ) : (
                      <Typography variant="caption" color="text.disabled">
                        Đã khóa
                      </Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))}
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

      <BranchRevenueDialog
        key={`rev-dialog-${month}-${revenueDialogOpen ? "open" : "closed"}`}
        open={revenueDialogOpen}
        month={month}
        branches={branches}
        initialRevenues={revenuesSnapshot}
        submitting={submitting}
        onClose={() => setRevenueDialogOpen(false)}
        onSave={onSaveRevenues}
      />

      <ExcelWorkdaysImportDialog
        open={excelOpen}
        month={month}
        isLocked={isLocked}
        submitting={submitting}
        onClose={() => setExcelOpen(false)}
        onImportRows={onImportExcelRows}
      />

      <Dialog
        open={Boolean(editTarget)}
        onClose={submitting ? undefined : () => setEditTarget(null)}
        maxWidth="xs"
        fullWidth
        fullScreen={isMobile}
        slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3 } } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Cập nhật số liệu: {editTarget?.employeeName}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info" sx={{ fontSize: "0.78rem" }}>
              Công chuẩn kỳ {month}: <strong>{standardWorkDays} ngày</strong> ({calendarDays} - 4). Hỗ
              trợ nhập tối đa <strong>{MAX_VALID_WORK_DAYS} công</strong> (gồm tăng ca); việc khóa
              trần 100% hay tính vượt trần áp dụng theo quy tắc của chức vụ.
            </Alert>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Doanh thu cá nhân (VNĐ)"
              value={editRevenueInput}
              onChange={(e) => setEditRevenueInput(e.target.value)}
              slotProps={{ htmlInput: { min: 0, step: 100000 } }}
            />
            <TextField
              fullWidth
              size="small"
              type="number"
              label={`Số ngày công thực tế (Tối đa ${MAX_VALID_WORK_DAYS})`}
              value={editWorkDaysInput}
              onChange={(e) => setEditWorkDaysInput(e.target.value)}
              slotProps={{ htmlInput: { min: 0, max: MAX_VALID_WORK_DAYS, step: 0.5 } }}
            />
            <TextField
              fullWidth
              size="small"
              label="Ghi chú chi trả"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setEditTarget(null)}
            disabled={submitting}
            color="inherit"
            size="small"
          >
            Hủy
          </Button>
          <Button
            variant="contained"
            size="small"
            disabled={submitting}
            onClick={() => setEditConfirmOpen(true)}
          >
            Tiếp tục lưu
          </Button>
        </DialogActions>
      </Dialog>

      <PayrollConfirmDialog
        open={editConfirmOpen}
        title="Xác nhận cập nhật số liệu nhân viên"
        description={`Tính lại hoa hồng cho ${editTarget?.employeeName} (${editTarget?.employeeCode}):`}
        details={[
          { label: "Doanh thu cá nhân", value: formatVnd(editRevenue) },
          { label: "Ngày công", value: `${editWorkDays} / ${standardWorkDays} công chuẩn` },
        ]}
        confirmLabel="Xác nhận cập nhật"
        submitting={submitting}
        onClose={() => setEditConfirmOpen(false)}
        onConfirm={async () => {
          if (!editTarget) return;
          await onUpdateSinglePayout({
            payoutId: editTarget.id,
            revenueAmount: editRevenue,
            workDays: editWorkDays,
            paymentNote: editNote,
          });
          setEditConfirmOpen(false);
          setEditTarget(null);
        }}
      />
    </Stack>
  );
}
