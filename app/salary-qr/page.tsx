/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
  Snackbar,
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
import PersonAddRoundedIcon from "@mui/icons-material/PersonAddRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import {
  SOFT_CARD_SX,
  SOFT_INPUT_SX,
  SOFT_SELECT_MENU_PROPS,
} from "@/components/common/payrollUiStyles";
import {
  DEFAULT_PAGE_SIZE,
  formatVnd,
  formatYearMonthLabel,
  getCurrentYearMonth,
} from "@/app/helpers/payroll-rules";
import { PayrollConfirmDialog } from "@/components/payroll-rules/PayrollConfirmDialog";
import {
  EmployeeQrPayload,
  EmployeeVietQrDialog,
} from "@/components/payroll/EmployeeVietQrDialog";
import {
  SalaryImportDuplicateMode,
  SalaryQrImportDialog,
  SalaryQrImportRow,
} from "@/components/salary-qr/SalaryQrImportDialog";

interface ExcelSalaryRecord {
  id: string;
  month: string;
  employeeCode: string;
  employeeName: string;
  bankName: string;
  bankAccountNumber: string;
  salaryAmount: number;
  paymentStatus: "PENDING" | "PAID";
  note: string | null;
}

export default function SalaryQrPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [records, setRecords] = useState<ExcelSalaryRecord[]>([]);
  const [knownEmployeeCodes, setKnownEmployeeCodes] = useState<string[]>([]);

  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "PAID">("ALL");
  const [page, setPage] = useState<number>(0);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [qrTarget, setQrTarget] = useState<EmployeeQrPayload | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExcelSalaryRecord | "MONTH" | null>(null);

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formCode, setFormCode] = useState<string>("");
  const [formName, setFormName] = useState<string>("");
  const [formBank, setFormBank] = useState<string>("");
  const [formStk, setFormStk] = useState<string>("");
  const [formSalary, setFormSalary] = useState<number>(0);
  const [formNote, setFormNote] = useState<string>("");

  const fetchMonthData = useCallback(async (targetMonth: string) => {
    if (!targetMonth) return;
    try {
      setErrorMsg(null);
      const res = await fetch(`/api/salary-qr?month=${encodeURIComponent(targetMonth)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Không thể tải dữ liệu.");
      setAvailableMonths(json.availableMonths ?? [targetMonth]);
      setRecords(json.records ?? []);
      setKnownEmployeeCodes(json.knownEmployeeCodes ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedMonth) {
      setSelectedMonth(getCurrentYearMonth());
      return;
    }
    void fetchMonthData(selectedMonth);
  }, [fetchMonthData, selectedMonth]);

  const runMutation = async (fn: () => Promise<void>, successMessage: string) => {
    if (submitting) return;
    try {
      setSubmitting(true);
      setErrorMsg(null);
      await fn();
      await fetchMonthData(selectedMonth);
      setToastMsg(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Thao tác thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setFormCode("");
    setFormName("");
    setFormBank("");
    setFormStk("");
    setFormSalary(0);
    setFormNote("");
    setFormOpen(true);
  };

  const openEditForm = (row: ExcelSalaryRecord) => {
    setEditingId(row.id);
    setFormCode(row.employeeCode);
    setFormName(row.employeeName);
    setFormBank(row.bankName);
    setFormStk(row.bankAccountNumber);
    setFormSalary(row.salaryAmount);
    setFormNote(row.note ?? "");
    setFormOpen(true);
  };

  const filtered = records.filter((r) => {
    if (statusFilter !== "ALL" && r.paymentStatus !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.employeeCode.toLowerCase().includes(q) ||
      r.employeeName.toLowerCase().includes(q) ||
      r.bankAccountNumber.toLowerCase().includes(q)
    );
  });

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE) - 1));
  const paged = filtered.slice(
    safePage * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
  );
  const totalSalary = filtered.reduce((sum, r) => sum + r.salaryAmount, 0);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
      <Box sx={{ mb: 2.5 }}>
        <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>
          Lương Excel &amp; VietQR Theo Tháng
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Import file Excel (Mã NV &amp; Lương) theo từng tháng, chỉnh sửa CRUD và tạo mã VietQR nhanh
        </Typography>
      </Box>

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
          {errorMsg}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ ...SOFT_CARD_SX, mb: 2.5 }}>
        <Grid container spacing={1.5} sx={{ alignItems: "center" }}>
          <Grid size={{ xs: 12, sm: 4, md: 3 }}>
            <FormControl fullWidth size="small" sx={SOFT_INPUT_SX}>
              <InputLabel id="salary-qr-month">Tháng lương</InputLabel>
              <Select<string>
                labelId="salary-qr-month"
                label="Tháng lương"
                value={selectedMonth}
                MenuProps={SOFT_SELECT_MENU_PROPS}
                onChange={(e: SelectChangeEvent<string>) => {
                  setPage(0);
                  setSelectedMonth(e.target.value);
                }}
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
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ justifyContent: { sm: "flex-end" }, flexWrap: "wrap", alignItems: "center" }}
            >
              <Button
                variant="outlined"
                size="small"
                startIcon={<PersonAddRoundedIcon />}
                disabled={submitting}
                onClick={openCreateForm}
              >
                Thêm nhân viên
              </Button>
              <Button
                variant="contained"
                size="small"
                startIcon={<UploadFileRoundedIcon />}
                disabled={submitting}
                onClick={() => setImportOpen(true)}
              >
                Import Excel lương
              </Button>
              {records.length > 0 && (
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  startIcon={<DeleteOutlineRoundedIcon />}
                  disabled={submitting}
                  onClick={() => setDeleteTarget("MONTH")}
                >
                  Xóa tháng này
                </Button>
              )}
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      {loading ? (
        <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
          <CircularProgress />
        </Box>
      ) : (
        <Paper variant="outlined" sx={SOFT_CARD_SX}>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f8fafc" }}>
                <Typography variant="caption" color="text.secondary">
                  Số nhân viên ({selectedMonth})
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {filtered.length} nhân viên
                </Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#eff6ff" }}>
                <Typography variant="caption" color="text.secondary">
                  Tổng tiền lương
                </Typography>
                <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 700 }}>
                  {formatVnd(totalSalary)}
                </Typography>
              </Box>
            </Grid>
          </Grid>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mb: 2 }}>
            <TextField
              size="small"
              placeholder="Tìm mã NV, họ tên, STK..."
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
              <InputLabel id="salary-qr-status">Trạng thái</InputLabel>
              <Select<"ALL" | "PENDING" | "PAID">
                labelId="salary-qr-status"
                label="Trạng thái"
                value={statusFilter}
                MenuProps={SOFT_SELECT_MENU_PROPS}
                onChange={(e: SelectChangeEvent<"ALL" | "PENDING" | "PAID">) => {
                  setStatusFilter(e.target.value as "ALL" | "PENDING" | "PAID");
                  setPage(0);
                }}
              >
                <MenuItem value="ALL">Tất cả ({records.length})</MenuItem>
                <MenuItem value="PENDING">Chờ thanh toán</MenuItem>
                <MenuItem value="PAID">Đã thanh toán</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          {filtered.length === 0 ? (
            <Alert severity="info" sx={{ borderRadius: 2.5 }}>
              Chưa có dữ liệu lương cho kỳ {selectedMonth}. Hãy bấm <strong>Import Excel lương</strong>{" "}
              hoặc <strong>Thêm nhân viên</strong>.
            </Alert>
          ) : (
            <>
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
                          {row.bankName
                            ? `${row.bankName} • ${row.bankAccountNumber}`
                            : "Chưa có STK"}
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        color={row.paymentStatus === "PAID" ? "success" : "warning"}
                        label={row.paymentStatus === "PAID" ? "Đã trả" : "Chờ trả"}
                      />
                    </Stack>

                    <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700, my: 0.75 }}>
                      Lương: {formatVnd(row.salaryAmount)}
                    </Typography>

                    <Divider sx={{ my: 1 }} />
                    <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<QrCode2RoundedIcon fontSize="small" />}
                        onClick={() =>
                          setQrTarget({
                            employeeCode: row.employeeCode,
                            employeeName: row.employeeName,
                            bankName: row.bankName,
                            bankAccountNumber: row.bankAccountNumber,
                            amount: row.salaryAmount,
                            month: selectedMonth,
                            notePrefix: "LUONG",
                          })
                        }
                      >
                        QR
                      </Button>
                      <Button size="small" onClick={() => openEditForm(row)}>
                        Sửa
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        onClick={() => setDeleteTarget(row)}
                      >
                        Xóa
                      </Button>
                    </Stack>
                  </Box>
                ))}
              </Stack>

              {/* Desktop Table */}
              <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: "grey.50" }}>
                      <TableCell sx={{ fontWeight: 700 }}>Mã NV</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Họ tên</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Ngân hàng / STK</TableCell>
                      <TableCell sx={{ fontWeight: 700 }} align="right">
                        Tiền lương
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
                    {paged.map((row) => (
                      <TableRow key={row.id} hover>
                        <TableCell>{row.employeeCode}</TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {row.employeeName}
                          </Typography>
                          {row.note && (
                            <Typography variant="caption" color="text.secondary">
                              {row.note}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" color="text.secondary">
                            {row.bankName
                              ? `${row.bankName} — ${row.bankAccountNumber}`
                              : "Chưa cập nhật"}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                            {formatVnd(row.salaryAmount)}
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
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={() =>
                                  setQrTarget({
                                    employeeCode: row.employeeCode,
                                    employeeName: row.employeeName,
                                    bankName: row.bankName,
                                    bankAccountNumber: row.bankAccountNumber,
                                    amount: row.salaryAmount,
                                    month: selectedMonth,
                                    notePrefix: "LUONG",
                                  })
                                }
                              >
                                <QrCode2RoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip
                              title={
                                row.paymentStatus === "PAID"
                                  ? "Hoàn về chờ trả"
                                  : "Xác nhận đã trả"
                              }
                            >
                              <IconButton
                                size="small"
                                color={row.paymentStatus === "PAID" ? "default" : "success"}
                                onClick={() =>
                                  void runMutation(async () => {
                                    const res = await fetch("/api/salary-qr", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        action: "TOGGLE_PAID",
                                        month: selectedMonth,
                                        id: row.id,
                                        markPaid: row.paymentStatus !== "PAID",
                                      }),
                                    });
                                    const json = await res.json();
                                    if (!res.ok) throw new Error(json.error);
                                  }, "Đã cập nhật trạng thái chi trả.")
                                }
                              >
                                <CheckCircleRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Sửa">
                              <IconButton size="small" onClick={() => openEditForm(row)}>
                                <EditRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Xóa">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => setDeleteTarget(row)}
                              >
                                <DeleteOutlineRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Stack>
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
            </>
          )}
        </Paper>
      )}

      <SalaryQrImportDialog
        open={importOpen}
        month={selectedMonth}
        existingSalariesByCode={Object.fromEntries(
          records.map((r) => [r.employeeCode.trim().toLowerCase(), r.salaryAmount])
        )}
        knownEmployeeCodes={knownEmployeeCodes}
        submitting={submitting}
        onClose={() => setImportOpen(false)}
        onImportRows={(rows: SalaryQrImportRow[], mode: SalaryImportDuplicateMode) =>
          runMutation(async () => {
            const res = await fetch("/api/salary-qr", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "IMPORT_EXCEL", month: selectedMonth, rows, mode }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Import thất bại.");
          }, `Đã import dữ liệu lương vào tháng ${selectedMonth}.`)
        }
      />

      <EmployeeVietQrDialog target={qrTarget} onClose={() => setQrTarget(null)} />

      {/* Form Thêm / Sửa 1 nhân viên */}
      <Dialog
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        maxWidth="xs"
        fullWidth
        fullScreen={isMobile}
        slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3 } } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingId ? "Cập nhật lương nhân viên" : `Thêm lương tháng ${selectedMonth}`}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              size="small"
              label="Mã NV *"
              value={formCode}
              disabled={Boolean(editingId)}
              onChange={(e) => setFormCode(e.target.value)}
            />
            <TextField
              fullWidth
              size="small"
              label="Họ tên (Để trống = tự lấy theo Mã NV)"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
            />
            <TextField
              fullWidth
              size="small"
              label="Ngân hàng (Để trống = tự lấy)"
              value={formBank}
              onChange={(e) => setFormBank(e.target.value)}
            />
            <TextField
              fullWidth
              size="small"
              label="Số tài khoản (Để trống = tự lấy)"
              value={formStk}
              onChange={(e) => setFormStk(e.target.value)}
            />
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Tiền lương (VNĐ) *"
              value={formSalary}
              onChange={(e) => setFormSalary(Math.max(0, Number(e.target.value)))}
              slotProps={{ htmlInput: { min: 0, step: 100000 } }}
            />
            <TextField
              fullWidth
              size="small"
              label="Ghi chú"
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setFormOpen(false)} disabled={submitting} color="inherit" size="small">
            Hủy
          </Button>
          <Button
            variant="contained"
            size="small"
            disabled={submitting || !formCode.trim()}
            onClick={() =>
              void runMutation(async () => {
                const res = await fetch("/api/salary-qr", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "UPSERT_ROW",
                    month: selectedMonth,
                    id: editingId,
                    employeeCode: formCode,
                    employeeName: formName,
                    bankName: formBank,
                    bankAccountNumber: formStk,
                    salaryAmount: formSalary,
                    note: formNote,
                  }),
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error);
                setFormOpen(false);
              }, editingId ? "Đã cập nhật bản ghi." : "Đã thêm vào bảng lương.")
            }
          >
            Lưu
          </Button>
        </DialogActions>
      </Dialog>

      <PayrollConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget === "MONTH" ? `Xóa dữ liệu tháng ${selectedMonth}` : "Xóa nhân viên"}
        description={
          deleteTarget === "MONTH"
            ? `Bạn có chắc muốn xóa toàn bộ danh sách lương Excel của tháng ${selectedMonth}?`
            : deleteTarget
              ? `Xóa bản ghi của ${deleteTarget.employeeName} (${deleteTarget.employeeCode})?`
              : ""
        }
        confirmLabel="Xác nhận xóa"
        confirmColor="error"
        submitting={submitting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const url =
            deleteTarget === "MONTH"
              ? `/api/salary-qr?month=${encodeURIComponent(selectedMonth)}`
              : `/api/salary-qr?id=${encodeURIComponent(deleteTarget.id)}`;
          await runMutation(async () => {
            const res = await fetch(url, { method: "DELETE" });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error);
          }, "Đã xóa dữ liệu.");
          setDeleteTarget(null);
        }}
      />

      <Snackbar
        open={Boolean(toastMsg)}
        autoHideDuration={3500}
        onClose={() => setToastMsg(null)}
        message={toastMsg}
      />
    </Container>
  );
}
