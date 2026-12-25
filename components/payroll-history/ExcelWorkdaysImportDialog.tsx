"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow,
    Typography,
} from "@mui/material";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import {
    DEFAULT_PAGE_SIZE,
    formatVnd,
    getCalendarDaysForYearMonth,
    getStandardWorkDaysForMonth,
} from "@/app/helpers/payroll-rules";
import { MAX_VALID_WORK_DAYS } from "@/app/helpers/commission/constants";
import {
    parseCurrencyNumber,
    parseWorkdaysNumber,
} from "@/app/helpers/excel-normalizer";
import { ExcelPayoutImportRow } from "@/types/hr";
import { PayrollConfirmDialog } from "../payroll-rules/PayrollConfirmDialog";

interface ExcelWorkdaysImportDialogProps {
    open: boolean;
    month: string;
    isLocked: boolean;
    submitting: boolean;
    onClose: () => void;
    onImportRows: (rows: ExcelPayoutImportRow[]) => Promise<void>;
}

export function ExcelWorkdaysImportDialog({
    open,
    month,
    isLocked,
    submitting,
    onClose,
    onImportRows,
}: ExcelWorkdaysImportDialogProps) {
    const [rows, setRows] = useState<ExcelPayoutImportRow[]>([]);
    const [parseError, setParseError] = useState<string | null>(null);
    const [clampedWarningCount, setClampedWarningCount] = useState<number>(0);
    const [page, setPage] = useState<number>(0);
    const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

    const calendarDays = getCalendarDaysForYearMonth(month);
    const standardWorkDays = getStandardWorkDaysForMonth(month);

    const handleCloseDialog = () => {
        setRows([]);
        setParseError(null);
        setClampedWarningCount(0);
        setPage(0);
        onClose();
    };

    const handleFileChange = async (file: File | undefined) => {
        if (!file) return;
        setParseError(null);
        setClampedWarningCount(0);
        setPage(0);

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
                raw: false,
                defval: "",
            });

            const parsed: ExcelPayoutImportRow[] = [];
            let clampedCount = 0;

            for (const item of rawJson) {
                const code = String(
                    item["Mã NV"] ?? item["Mã"] ?? item["employeeCode"] ?? item["MaNV"] ?? ""
                ).trim();
                if (!code) continue;

                const name = String(
                    item["Họ tên"] ?? item["Nhân viên"] ?? item["employeeName"] ?? item["HoTen"] ?? ""
                ).trim();

                const rawRevenueVal =
                    item["Doanh thu"] ?? item["revenueAmount"] ?? item["DoanhThu"] ?? 0;
                const parsedRevenue = parseCurrencyNumber(rawRevenueVal);

                const rawWorkCell = item["Số ngày công"] ?? item["Ngày công"] ?? item["workDays"];
                const hasWorkValue = String(rawWorkCell ?? "").trim() !== "";
                const parsedWork = parseWorkdaysNumber(rawWorkCell);

                let safeWorkDays = standardWorkDays;
                if (hasWorkValue && Number.isFinite(parsedWork)) {
                    if (parsedWork < 0 || parsedWork > MAX_VALID_WORK_DAYS) {
                        clampedCount += 1;
                    }
                    safeWorkDays = Math.min(
                        MAX_VALID_WORK_DAYS,
                        Math.max(0, Number(parsedWork.toFixed(2)))
                    );
                }

                parsed.push({
                    employeeCode: code,
                    employeeName: name || undefined,
                    revenueAmount: Number.isFinite(parsedRevenue)
                        ? Math.max(0, parsedRevenue)
                        : 0,
                    workDays: safeWorkDays,
                });
            }

            if (parsed.length === 0) {
                setParseError(
                    "Không tìm thấy dữ liệu hợp lệ. File Excel cần có cột: 'Mã NV', 'Doanh thu', 'Số ngày công'."
                );
                setRows([]);
                return;
            }

            setClampedWarningCount(clampedCount);
            setRows(parsed);
        } catch {
            setParseError("Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx / .xls / .csv.");
            setRows([]);
        }
    };

    const safePage = Math.min(page, Math.max(0, Math.ceil(rows.length / DEFAULT_PAGE_SIZE) - 1));
    const pagedRows = rows.slice(
        safePage * DEFAULT_PAGE_SIZE,
        safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
    );

    return (
        <>
            <Dialog
                open={open}
                onClose={submitting ? undefined : handleCloseDialog}
                maxWidth="md"
                fullWidth
                slotProps={{ paper: { sx: { borderRadius: 3 } } }}
            >
                <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                    Import Doanh Thu &amp; Số Ngày Công ({month})
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 0.5 }}>
                        <Alert severity="info" sx={{ borderRadius: 2 }}>
                            Kỳ <strong>{month}</strong> có <strong>{calendarDays} ngày</strong> → Công thức công
                            chuẩn = <strong>{calendarDays} - 4 = {standardWorkDays} ngày công</strong>. Nếu ô
                            ngày công để trống, hệ thống tự điền <strong>{standardWorkDays}</strong>.
                        </Alert>

                        {isLocked && (
                            <Alert severity="error">
                                Kỳ lương {month} đã khóa sổ. Bạn cần mở khóa trước khi import dữ liệu mới.
                            </Alert>
                        )}

                        <Box
                            sx={{
                                p: 2,
                                borderRadius: 2.5,
                                border: "1px dashed",
                                borderColor: "primary.main",
                                bgcolor: "#f8fafc",
                                textAlign: "center",
                            }}
                        >
                            <Button
                                component="label"
                                variant="outlined"
                                startIcon={<UploadFileRoundedIcon />}
                                disabled={isLocked || submitting}
                            >
                                Chọn file Excel (.xlsx, .xls, .csv)
                                <input
                                    type="file"
                                    hidden
                                    accept=".xlsx,.xls,.csv"
                                    onChange={(e) => {
                                        void handleFileChange(e.target.files?.[0]);
                                        e.target.value = "";
                                    }}
                                />
                            </Button>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                                Tên cột hỗ trợ: <strong>Mã NV</strong>, <strong>Họ tên</strong>,{" "}
                                <strong>Doanh thu</strong>, <strong>Số ngày công</strong>
                            </Typography>
                        </Box>

                        {parseError && <Alert severity="warning">{parseError}</Alert>}

                        {clampedWarningCount > 0 && (
                            <Alert severity="warning">
                                Có {clampedWarningCount} dòng có số ngày công nhỏ hơn 0 hoặc lớn hơn{" "}
                                {MAX_VALID_WORK_DAYS} ngày (trần hỗ trợ tăng ca) đã được giới hạn về
                                khoảng hợp lệ [0 – {MAX_VALID_WORK_DAYS}].
                            </Alert>
                        )}

                        {rows.length > 0 && (
                            <Box>
                                <Stack
                                    direction="row"
                                    sx={{ mb: 1, justifyContent: "space-between", alignItems: "center" }}
                                >
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        Xem trước dữ liệu ({rows.length} nhân viên)
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color="primary"
                                        variant="outlined"
                                        label={`Công chuẩn kỳ ${month}: ${standardWorkDays} ngày`}
                                    />
                                </Stack>
                                <TableContainer sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                                    <Table size="small">
                                        <TableHead sx={{ bgcolor: "#f1f5f9" }}>
                                            <TableRow>
                                                <TableCell>Mã NV</TableCell>
                                                <TableCell>Họ tên</TableCell>
                                                <TableCell align="right">Doanh thu</TableCell>
                                                <TableCell align="right">Công thực tế / Chuẩn</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {pagedRows.map((r, idx) => (
                                                <TableRow key={`${r.employeeCode}-${idx}`}>
                                                    <TableCell sx={{ fontWeight: 600 }}>{r.employeeCode}</TableCell>
                                                    <TableCell>{r.employeeName || "—"}</TableCell>
                                                    <TableCell align="right">{formatVnd(r.revenueAmount)}</TableCell>
                                                    <TableCell align="right">
                                                        <strong>{r.workDays}</strong> / {standardWorkDays} công
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                                <TablePagination
                                    component="div"
                                    count={rows.length}
                                    page={safePage}
                                    onPageChange={(_, newPage) => setPage(newPage)}
                                    rowsPerPage={DEFAULT_PAGE_SIZE}
                                    rowsPerPageOptions={[DEFAULT_PAGE_SIZE]}
                                    labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count} dòng`}
                                />
                            </Box>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={handleCloseDialog} disabled={submitting} color="inherit" size="small">
                        Đóng
                    </Button>
                    <Button
                        variant="contained"
                        size="small"
                        disabled={isLocked || submitting || rows.length === 0}
                        onClick={() => setConfirmOpen(true)}
                    >
                        Áp dụng vào bảng lương ({rows.length})
                    </Button>
                </DialogActions>
            </Dialog>

            <PayrollConfirmDialog
                open={confirmOpen}
                title="Xác nhận import doanh thu & ngày công"
                description={`Hệ thống sẽ cập nhật số liệu và tính lại hoa hồng kỳ ${month} theo công chuẩn ${standardWorkDays} ngày:`}
                details={[
                    { label: "Kỳ lương", value: `${month} (${calendarDays} ngày dương lịch)` },
                    { label: "Công chuẩn áp dụng", value: `${standardWorkDays} ngày (${calendarDays} - 4)` },
                    { label: "Số dòng hợp lệ", value: `${rows.length} nhân viên` },
                ]}
                confirmLabel="Xác nhận import"
                submitting={submitting}
                onClose={() => setConfirmOpen(false)}
                onConfirm={async () => {
                    await onImportRows(rows);
                    setConfirmOpen(false);
                    setRows([]);
                    onClose();
                }}
            />
        </>
    );
}