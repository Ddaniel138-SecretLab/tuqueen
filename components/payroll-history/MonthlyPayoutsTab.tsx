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
import CalculateRoundedIcon from "@mui/icons-material/CalculateRounded";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import LockOpenRoundedIcon from "@mui/icons-material/LockOpenRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import {
    DEFAULT_PAGE_SIZE,
    formatIsoDateVi,
    formatVnd,
    formatYearMonthLabel,
    getCalendarDaysForYearMonth,
    getStandardWorkDaysForMonth,
} from "@/app/helpers/payroll-rules";
import {
    ExcelPayoutImportRow,
    MonthlyPayrollPayoutRecord,
    PayrollMonthlySnapshot,
} from "@/types/hr";
import { PayrollConfirmDialog } from "../payroll-rules/PayrollConfirmDialog";
import { ExcelWorkdaysImportDialog } from "./ExcelWorkdaysImportDialog";

interface MonthlyPayoutsTabProps {
    month: string;
    availableMonths: string[];
    snapshot: PayrollMonthlySnapshot | null;
    payouts: MonthlyPayrollPayoutRecord[];
    submitting: boolean;
    onChangeMonth: (nextMonth: string) => void;
    onGenerateMonth: (syncCurrentRules: boolean) => Promise<void>;
    onImportExcelRows: (rows: ExcelPayoutImportRow[]) => Promise<void>;
    onUpdateSinglePayout: (params: {
        payoutId: string;
        revenueAmount: number;
        workDays: number;
        paymentNote: string;
    }) => Promise<void>;
    onTogglePaidStatus: (payoutId: string, markPaid: boolean) => Promise<void>;
    onBulkMarkPaid: (payoutIds: string[]) => Promise<void>;
    onToggleLockSnapshot: (lock: boolean) => Promise<void>;
}

export function MonthlyPayoutsTab({
    month,
    availableMonths,
    snapshot,
    payouts,
    submitting,
    onChangeMonth,
    onGenerateMonth,
    onImportExcelRows,
    onUpdateSinglePayout,
    onTogglePaidStatus,
    onBulkMarkPaid,
    onToggleLockSnapshot,
}: MonthlyPayoutsTabProps) {
    const [search, setSearch] = useState<string>("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "PAID">("ALL");
    const [page, setPage] = useState<number>(0);

    const [excelOpen, setExcelOpen] = useState<boolean>(false);
    const [confirmAction, setConfirmAction] = useState<
        | { type: "GENERATE"; sync: boolean }
        | { type: "LOCK"; lock: boolean }
        | { type: "BULK_PAID"; ids: string[] }
        | { type: "SINGLE_PAID"; record: MonthlyPayrollPayoutRecord; markPaid: boolean }
        | null
    >(null);

    const [editTarget, setEditTarget] = useState<MonthlyPayrollPayoutRecord | null>(null);
    const [editRevenue, setEditRevenue] = useState<number>(0);
    const [editWorkDays, setEditWorkDays] = useState<number>(0);
    const [editNote, setEditNote] = useState<string>("");
    const [editConfirmOpen, setEditConfirmOpen] = useState<boolean>(false);

    const isLocked = Boolean(snapshot?.isLocked);
    const calendarDays = getCalendarDaysForYearMonth(month);
    const standardWorkDays = getStandardWorkDaysForMonth(month);

    const filteredPayouts = payouts.filter((item) => {
        if (statusFilter !== "ALL" && item.paymentStatus !== statusFilter) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            item.employeeCode.toLowerCase().includes(q) ||
            item.employeeName.toLowerCase().includes(q) ||
            item.position.toLowerCase().includes(q)
        );
    });

    const safePage = Math.min(
        page,
        Math.max(0, Math.ceil(filteredPayouts.length / DEFAULT_PAGE_SIZE) - 1)
    );
    const pagedPayouts = filteredPayouts.slice(
        safePage * DEFAULT_PAGE_SIZE,
        safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
    );

    const totalCommission = filteredPayouts.reduce((s, r) => s + r.commissionAmount, 0);
    const totalSeniority = filteredPayouts.reduce((s, r) => s + r.seniorityBonusAmount, 0);
    const totalGrand = filteredPayouts.reduce((s, r) => s + r.totalPayoutAmount, 0);
    const pendingFilteredIds = filteredPayouts
        .filter((r) => r.paymentStatus === "PENDING")
        .map((r) => r.id);

    const openEditDialog = (record: MonthlyPayrollPayoutRecord) => {
        setEditTarget(record);
        setEditRevenue(record.revenueAmount);
        setEditWorkDays(record.workDays);
        setEditNote(record.paymentNote ?? "");
    };

    return (
        <Stack spacing={2}>
            {/* Thanh điều khiển kỳ lương */}
            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
                <Grid container spacing={1.5} sx={{ alignItems: "center" }}>
                    <Grid size={{ xs: 12, sm: 4, md: 3 }}>
                        <FormControl fullWidth size="small">
                            <InputLabel id="payout-month-select">Kỳ lương (Tháng)</InputLabel>
                            <Select<string>
                                labelId="payout-month-select"
                                label="Kỳ lương (Tháng)"
                                value={month}
                                onChange={(e: SelectChangeEvent<string>) => {
                                    setPage(0);
                                    onChangeMonth(e.target.value);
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
                            direction={{ xs: "column", sm: "row" }}
                            spacing={1}
                            sx={{ justifyContent: { sm: "flex-end" }, flexWrap: "wrap", gap: 1 }}
                        >
                            <Button
                                variant="contained"
                                size="small"
                                startIcon={<CalculateRoundedIcon />}
                                disabled={submitting || isLocked}
                                onClick={() => setConfirmAction({ type: "GENERATE", sync: false })}
                            >
                                {payouts.length === 0 ? "Khởi tạo bảng kê" : "Tính lại kỳ"}
                            </Button>

                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={<UploadFileRoundedIcon />}
                                disabled={submitting || isLocked || payouts.length === 0}
                                onClick={() => setExcelOpen(true)}
                            >
                                Import Excel công &amp; DT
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

                {/* Thông tin Snapshot & Công chuẩn của tháng */}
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
                    <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1}
                        sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1 }}
                    >
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 0.75 }}>
                            <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={`Công chuẩn ${month}: ${standardWorkDays} ngày (${calendarDays} - 4)`}
                            />
                            {snapshot && (
                                <Chip
                                    size="small"
                                    color={isLocked ? "error" : "success"}
                                    label={isLocked ? "Đã khóa sổ" : "Đang mở kỳ"}
                                />
                            )}
                        </Stack>
                    </Stack>

                    {snapshot ? (
                        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
                            <Typography variant="caption" color="text.secondary">
                                • <strong>Hoa hồng:</strong> Chốt ngày{" "}
                                <strong>{formatIsoDateVi(snapshot.commissionCutoffDate)}</strong> — Thanh toán
                                ngày <strong>{formatIsoDateVi(snapshot.commissionPayoutDate)}</strong>
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                • <strong>Thâm niên:</strong> Chốt cut-off đến{" "}
                                <strong>{formatIsoDateVi(snapshot.seniorityCutoffDate)}</strong> — Thanh toán
                                ngày <strong>{formatIsoDateVi(snapshot.seniorityPayoutDate)}</strong>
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

            {/* Tổng hợp số liệu & Bộ lọc */}
            {payouts.length > 0 && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
                    <Grid container spacing={1.5} sx={{ mb: 2 }}>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#eff6ff" }}>
                                <Typography variant="caption" color="text.secondary">
                                    Tổng hoa hồng ({filteredPayouts.length} NV)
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
                                <InputLabel id="payout-status-filter">Trạng thái chi trả</InputLabel>
                                <Select<"ALL" | "PENDING" | "PAID">
                                    labelId="payout-status-filter"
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
                                onClick={() =>
                                    setConfirmAction({ type: "BULK_PAID", ids: pendingFilteredIds })
                                }
                            >
                                Duyệt đã trả ({pendingFilteredIds.length})
                            </Button>
                        )}
                    </Stack>

                    {/* Mobile Cards */}
                    <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
                        {pagedPayouts.map((row) => (
                            <Box
                                key={row.id}
                                sx={{
                                    p: 1.75,
                                    borderRadius: 2.5,
                                    border: "1px solid",
                                    borderColor: "divider",
                                }}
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
                                            {row.position} • Lương CB: {formatVnd(row.baseSalarySnapshot)}
                                        </Typography>
                                    </Box>
                                    <Chip
                                        size="small"
                                        color={row.paymentStatus === "PAID" ? "success" : "warning"}
                                        label={row.paymentStatus === "PAID" ? "Đã trả" : "Chờ trả"}
                                    />
                                </Stack>

                                <Stack spacing={0.4} sx={{ my: 1 }}>
                                    <Typography variant="caption" color="text.secondary">
                                        Doanh thu: <strong>{formatVnd(row.revenueAmount)}</strong> • Công:{" "}
                                        <strong>
                                            {row.workDays}/{row.standardWorkDaysSnapshot}
                                        </strong>{" "}
                                        ngày
                                    </Typography>
                                    <Typography variant="caption" color="primary.main">
                                        Hoa hồng: <strong>{formatVnd(row.commissionAmount)}</strong>
                                    </Typography>
                                    <Typography variant="caption" color="success.main">
                                        Thâm niên ({row.seniorityMonths} tháng
                                        {row.appliedSeniorityTier ? ` - ${row.appliedSeniorityTier.name}` : ""}):{" "}
                                        <strong>{formatVnd(row.seniorityBonusAmount)}</strong>
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 700, pt: 0.25 }}>
                                        Tổng cộng: {formatVnd(row.totalPayoutAmount)}
                                    </Typography>
                                </Stack>

                                <Divider sx={{ my: 1 }} />
                                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                                    {!isLocked && (
                                        <Button
                                            size="small"
                                            startIcon={<EditRoundedIcon fontSize="small" />}
                                            onClick={() => openEditDialog(row)}
                                        >
                                            Sửa số liệu
                                        </Button>
                                    )}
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
                                        {row.paymentStatus === "PAID" ? "Hoàn trạng thái" : "Đã thanh toán"}
                                    </Button>
                                </Stack>
                            </Box>
                        ))}
                    </Stack>

                    {/* Desktop Table */}
                    <TableContainer
                        sx={{
                            display: { xs: "none", md: "block" },
                            border: "1px solid",
                            borderColor: "divider",
                            borderRadius: 2.5,
                        }}
                    >
                        <Table size="small">
                            <TableHead sx={{ bgcolor: "#f8fafc" }}>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 700 }}>Nhân viên</TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        Doanh thu
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        Công / Chuẩn
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        Hoa hồng
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        Thưởng thâm niên
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        Tổng chi trả
                                    </TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 700 }}>
                                        Trạng thái
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        Thao tác
                                    </TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {pagedPayouts.map((row) => (
                                    <TableRow key={row.id} hover>
                                        <TableCell>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                {row.employeeName}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {row.employeeCode} • {row.position}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="right">{formatVnd(row.revenueAmount)}</TableCell>
                                        <TableCell align="right">
                                            <strong>{row.workDays}</strong> / {row.standardWorkDaysSnapshot}
                                        </TableCell>
                                        <TableCell align="right" sx={{ color: "primary.main", fontWeight: 600 }}>
                                            {formatVnd(row.commissionAmount)}
                                        </TableCell>
                                        <TableCell align="right">
                                            <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>
                                                {formatVnd(row.seniorityBonusAmount)}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {row.seniorityMonths} tháng
                                                {row.appliedSeniorityTier ? ` (${row.appliedSeniorityTier.name})` : ""}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                                            {formatVnd(row.totalPayoutAmount)}
                                        </TableCell>
                                        <TableCell align="center">
                                            <Chip
                                                size="small"
                                                color={row.paymentStatus === "PAID" ? "success" : "warning"}
                                                label={row.paymentStatus === "PAID" ? "Đã trả" : "Chờ trả"}
                                            />
                                        </TableCell>
                                        <TableCell align="right">
                                            {!isLocked && (
                                                <Tooltip title="Nhập doanh thu & ngày công">
                                                    <IconButton size="small" onClick={() => openEditDialog(row)}>
                                                        <EditRoundedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            <Tooltip
                                                title={
                                                    row.paymentStatus === "PAID"
                                                        ? "Chuyển về Chờ thanh toán"
                                                        : "Đánh dấu Đã thanh toán"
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
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    <TablePagination
                        component="div"
                        count={filteredPayouts.length}
                        page={safePage}
                        onPageChange={(_, newPage) => setPage(newPage)}
                        rowsPerPage={DEFAULT_PAGE_SIZE}
                        rowsPerPageOptions={[DEFAULT_PAGE_SIZE]}
                        labelDisplayedRows={({ from, to, count }) => `${from}–${to} trong ${count} nhân viên`}
                    />
                </Paper>
            )}

            {/* Import Excel Dialog */}
            <ExcelWorkdaysImportDialog
                open={excelOpen}
                month={month}
                isLocked={isLocked}
                submitting={submitting}
                onClose={() => setExcelOpen(false)}
                onImportRows={onImportExcelRows}
            />

            {/* Modal sửa doanh thu & ngày công 1 nhân viên */}
            <Dialog
                open={Boolean(editTarget)}
                onClose={submitting ? undefined : () => setEditTarget(null)}
                maxWidth="xs"
                fullWidth
                slotProps={{ paper: { sx: { borderRadius: 3 } } }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    Cập nhật số liệu: {editTarget?.employeeName}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 1 }}>
                        <Alert severity="info" sx={{ fontSize: "0.78rem" }}>
                            Công chuẩn kỳ {month}: <strong>{standardWorkDays} ngày</strong> ({calendarDays} - 4).
                        </Alert>
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            label="Doanh thu thực tế (VNĐ)"
                            value={editRevenue}
                            onChange={(e) => setEditRevenue(Math.max(0, Number(e.target.value)))}
                            slotProps={{ htmlInput: { min: 0, step: 100000 } }}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            label={`Số ngày công thực tế (Tối đa ${calendarDays})`}
                            value={editWorkDays}
                            onChange={(e) =>
                                setEditWorkDays(
                                    Math.min(calendarDays, Math.max(0, Number(e.target.value)))
                                )
                            }
                            slotProps={{ htmlInput: { min: 0, max: calendarDays, step: 0.5 } }}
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
                    <Button onClick={() => setEditTarget(null)} disabled={submitting} color="inherit" size="small">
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

            {/* Confirm Sửa 1 nhân viên */}
            <PayrollConfirmDialog
                open={editConfirmOpen}
                title="Xác nhận cập nhật số liệu nhân viên"
                description={`Tính lại hoa hồng cho ${editTarget?.employeeName} (${editTarget?.employeeCode}):`}
                details={[
                    { label: "Doanh thu", value: formatVnd(editRevenue) },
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

            {/* Confirm Các thao tác chính của kỳ lương */}
            <PayrollConfirmDialog
                open={Boolean(confirmAction)}
                title={
                    confirmAction?.type === "GENERATE"
                        ? confirmAction.sync
                            ? "Xác nhận đồng bộ lại khung chính sách mới"
                            : "Xác nhận tính toán bảng kê tháng"
                        : confirmAction?.type === "LOCK"
                            ? confirmAction.lock
                                ? "Xác nhận chốt sổ khóa kỳ lương"
                                : "Xác nhận mở khóa kỳ lương"
                            : confirmAction?.type === "BULK_PAID"
                                ? "Xác nhận thanh toán hàng loạt"
                                : "Xác nhận đổi trạng thái chi trả"
                }
                description={
                    confirmAction?.type === "GENERATE"
                        ? confirmAction.sync
                            ? `Hệ thống sẽ ghi đè snapshot kỳ ${month} bằng khung hoa hồng & thâm niên mới nhất hiện tại, sau đó tính lại toàn bộ nhân viên.`
                            : `Hệ thống sẽ tính toán bảng kê kỳ ${month} theo snapshot ngày chốt và công chuẩn ${standardWorkDays} ngày.`
                        : confirmAction?.type === "LOCK"
                            ? confirmAction.lock
                                ? `Sau khi khóa sổ kỳ ${month}, toàn bộ số liệu và snapshot sẽ đóng băng, không thể chỉnh sửa hay import thêm.`
                                : `Mở khóa kỳ ${month} sẽ cho phép chỉnh sửa số liệu và tính toán lại.`
                            : confirmAction?.type === "BULK_PAID"
                                ? `Đánh dấu "Đã thanh toán" cho toàn bộ ${confirmAction.ids.length} nhân viên đang chờ chi trả trong danh sách lọc?`
                                : confirmAction?.type === "SINGLE_PAID"
                                    ? `${confirmAction.markPaid ? "Đánh dấu Đã thanh toán" : "Chuyển về Chờ thanh toán"} cho ${confirmAction.record.employeeName}?`
                                    : ""
                }
                warningText={
                    confirmAction?.type === "LOCK" && confirmAction.lock
                        ? "Chỉ chốt sổ sau khi đã đối soát xong cả Hoa hồng và Thưởng thâm niên."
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
                    } else if (confirmAction.type === "LOCK") {
                        await onToggleLockSnapshot(confirmAction.lock);
                    } else if (confirmAction.type === "BULK_PAID") {
                        await onBulkMarkPaid(confirmAction.ids);
                    } else if (confirmAction.type === "SINGLE_PAID") {
                        await onTogglePaidStatus(confirmAction.record.id, confirmAction.markPaid);
                    }
                    setConfirmAction(null);
                }}
            />
        </Stack>
    );
}