"use client";

import { useMemo, useState } from "react";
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
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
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
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import { DEFAULT_PAGE_SIZE, formatVnd } from "@/app/helpers/payroll-rules";
import {
  cleanBankAccount,
  parseCurrencyNumber,
} from "@/app/helpers/excel-normalizer";

export type SalaryImportDuplicateMode = "SKIP_DUPLICATES" | "OVERWRITE_DUPLICATES";

export interface SalaryQrImportRow {
  employeeCode: string;
  employeeName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  salaryAmount: number;
  note?: string;
}

interface ParsedRowWithStatus extends SalaryQrImportRow {
  isDuplicateInMonth: boolean;
  isUnknownEmployee: boolean;
  existingSalary?: number;
}

interface SalaryQrImportDialogProps {
  open: boolean;
  month: string;
  existingSalariesByCode: Record<string, number>;
  knownEmployeeCodes: string[];
  submitting: boolean;
  onClose: () => void;
  onImportRows: (rows: SalaryQrImportRow[], mode: SalaryImportDuplicateMode) => Promise<void>;
}

function findColumnValue(item: Record<string, unknown>, exactKeys: string[], pattern?: RegExp): unknown {
  for (const key of exactKeys) {
    if (key in item && String(item[key] ?? "").trim() !== "") {
      return item[key];
    }
  }
  const normalizedMap = new Map<string, string>();
  for (const k of Object.keys(item)) {
    normalizedMap.set(k.trim().toLowerCase(), k);
  }
  for (const key of exactKeys) {
    const matchedKey = normalizedMap.get(key.toLowerCase());
    if (matchedKey && String(item[matchedKey] ?? "").trim() !== "") {
      return item[matchedKey];
    }
  }
  if (pattern) {
    for (const k of Object.keys(item)) {
      if (pattern.test(k.trim())) {
        return item[k];
      }
    }
  }
  return undefined;
}

export function SalaryQrImportDialog({
  open,
  month,
  existingSalariesByCode,
  knownEmployeeCodes,
  submitting,
  onClose,
  onImportRows,
}: SalaryQrImportDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [rows, setRows] = useState<SalaryQrImportRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [duplicateMode, setDuplicateMode] =
    useState<SalaryImportDuplicateMode>("SKIP_DUPLICATES");
  const [skipUnknown, setSkipUnknown] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "NEW" | "DUPLICATE">("ALL");
  const [page, setPage] = useState<number>(0);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setParseError(null);
    setPage(0);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        raw: false,
        defval: "",
      });

      const parsed: SalaryQrImportRow[] = [];
      const seenInFile = new Set<string>();

      for (const item of rawJson) {
        const rawCode = findColumnValue(item, [
          "Mã",
          "Mã NV",
          "Mã nhân viên",
          "MaNV",
          "employeeCode",
        ]);
        const code = String(rawCode ?? "").trim();
        if (!code) continue;

        const normCode = code.toLowerCase();
        if (seenInFile.has(normCode)) continue;
        seenInFile.add(normCode);

        const rawName = findColumnValue(item, [
          "Nhân viên",
          "Họ tên",
          "HoTen",
          "employeeName",
        ]);
        const rawSalary = findColumnValue(
          item,
          ["Lương", "Lương tháng", "Thực nhận", "Tiền lương", "Luong", "salaryAmount", "salary"],
          /mức lương|lương|thực nhận|salary/i
        );
        const rawBank = findColumnValue(item, ["Ngân hàng", "bankName"]);
        const rawStk = findColumnValue(item, [
          "Số tài khoản ngân hàng",
          "Số tài khoản",
          "STK",
          "bankAccountNumber",
        ]);
        const rawNote = findColumnValue(item, ["Ghi chú", "note"]);

        const numericSalary = parseCurrencyNumber(rawSalary);

        parsed.push({
          employeeCode: code,
          employeeName: String(rawName ?? "").trim() || undefined,
          bankName: String(rawBank ?? "").trim() || undefined,
          bankAccountNumber: cleanBankAccount(rawStk) || undefined,
          salaryAmount: Number.isFinite(numericSalary)
            ? Math.max(0, numericSalary)
            : 0,
          note: String(rawNote ?? "").trim() || undefined,
        });
      }

      if (parsed.length === 0) {
        setParseError(
          "Không tìm thấy dữ liệu hợp lệ. File Excel cần có cột 'Mã' (hoặc 'Mã NV') và cột 'Mức lương...' (hoặc 'Lương')."
        );
        setRows([]);
        return;
      }

      setRows(parsed);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Không thể đọc file Excel.");
      setRows([]);
    }
  };

  const knownSet = useMemo(() => new Set(knownEmployeeCodes), [knownEmployeeCodes]);

  const rowsWithStatus: ParsedRowWithStatus[] = useMemo(
    () =>
      rows.map((r) => {
        const key = r.employeeCode.trim().toLowerCase();
        const existingSalary = existingSalariesByCode[key];
        return {
          ...r,
          isDuplicateInMonth: existingSalary !== undefined,
          isUnknownEmployee: !knownSet.has(key),
          existingSalary,
        };
      }),
    [rows, existingSalariesByCode, knownSet]
  );

  const newCount = rowsWithStatus.filter((r) => !r.isDuplicateInMonth).length;
  const dupCount = rowsWithStatus.filter((r) => r.isDuplicateInMonth).length;
  const unknownCount = rowsWithStatus.filter((r) => r.isUnknownEmployee).length;

  const filtered = rowsWithStatus.filter((r) => {
    if (statusFilter === "NEW") return !r.isDuplicateInMonth;
    if (statusFilter === "DUPLICATE") return r.isDuplicateInMonth;
    return true;
  });

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE) - 1));
  const paged = filtered.slice(
    safePage * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
  );

  const rowsToSubmit = rowsWithStatus.filter((r) => {
    if (skipUnknown && r.isUnknownEmployee) return false;
    if (duplicateMode === "SKIP_DUPLICATES" && r.isDuplicateInMonth) return false;
    return true;
  });
  const targetCount = rowsToSubmit.length;

  const handleCloseDialog = () => {
    setRows([]);
    setParseError(null);
    setPage(0);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : handleCloseDialog}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3.5 } } }}
    >
      <DialogTitle sx={{ fontWeight: 700 }}>Import Excel Lương Tháng {month}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            Hỗ trợ file Excel có cột <strong>Mã</strong> (hoặc <em>Mã NV</em>),{" "}
            <strong>Mức lương tháng...</strong> (hoặc <em>Lương</em>), cùng thông tin{" "}
            <em>Nhân viên, Ngân hàng, Số tài khoản</em>. Hệ thống tự lọc người mới &amp; người trùng
            trong tháng {month}.
          </Alert>

          <Box>
            <Button
              component="label"
              variant="outlined"
              startIcon={<UploadFileRoundedIcon />}
              disabled={submitting}
            >
              Chọn file Excel (.xlsx, .xls, .csv)
              <input
                hidden
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  void handleFileChange(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </Button>
          </Box>

          {parseError && <Alert severity="error">{parseError}</Alert>}

          {rows.length > 0 && (
            <>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                <Chip size="small" color="primary" label={`Tổng đọc được: ${rows.length}`} />
                <Chip size="small" color="success" label={`Chưa có (Mới): ${newCount}`} />
                <Chip
                  size="small"
                  color={dupCount > 0 ? "warning" : "default"}
                  label={`Trùng (Đã có): ${dupCount}`}
                />
                {unknownCount > 0 && (
                  <Chip
                    size="small"
                    color="error"
                    variant="outlined"
                    label={`Ngoài DS nhân viên: ${unknownCount}`}
                  />
                )}
              </Stack>

              {unknownCount > 0 && (
                <Alert severity="warning" sx={{ borderRadius: 2 }}>
                  Có <strong>{unknownCount}</strong> mã NV chưa có trong mục <strong>Nhân viên</strong>.
                  <Box sx={{ mt: 0.5 }}>
                    <RadioGroup
                      row
                      value={skipUnknown ? "SKIP" : "KEEP"}
                      onChange={(e) => setSkipUnknown(e.target.value === "SKIP")}
                    >
                      <FormControlLabel
                        value="KEEP"
                        control={<Radio size="small" />}
                        label={<Typography variant="caption">Vẫn nạp (lấy tên &amp; STK từ Excel)</Typography>}
                      />
                      <FormControlLabel
                        value="SKIP"
                        control={<Radio size="small" />}
                        label={<Typography variant="caption">Bỏ qua người ngoài DS NV</Typography>}
                      />
                    </RadioGroup>
                  </Box>
                </Alert>
              )}

              {dupCount > 0 && (
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    bgcolor: "#fffbeb",
                    border: "1px solid",
                    borderColor: "warning.light",
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, display: "block", mb: 0.5 }}>
                    Phát hiện {dupCount} nhân viên đã có trong bảng lương tháng {month}. Chọn cách xử
                    lý:
                  </Typography>
                  <RadioGroup
                    value={duplicateMode}
                    onChange={(e) => setDuplicateMode(e.target.value as SalaryImportDuplicateMode)}
                  >
                    <FormControlLabel
                      value="SKIP_DUPLICATES"
                      control={<Radio size="small" />}
                      label={
                        <Typography variant="body2">
                          Chỉ thêm <strong>{newCount}</strong> người chưa có (Bỏ qua {dupCount} người
                          trùng)
                        </Typography>
                      }
                    />
                    <FormControlLabel
                      value="OVERWRITE_DUPLICATES"
                      control={<Radio size="small" />}
                      label={
                        <Typography variant="body2">
                          Cập nhật mức lương mới cho {dupCount} người trùng + Thêm {newCount} người mới
                        </Typography>
                      }
                    />
                  </RadioGroup>
                </Box>
              )}

              <FormControl size="small" sx={{ maxWidth: 220 }}>
                <InputLabel id="import-filter-label">Lọc xem trước</InputLabel>
                <Select<"ALL" | "NEW" | "DUPLICATE">
                  labelId="import-filter-label"
                  label="Lọc xem trước"
                  value={statusFilter}
                  onChange={(e: SelectChangeEvent<"ALL" | "NEW" | "DUPLICATE">) => {
                    setStatusFilter(e.target.value as "ALL" | "NEW" | "DUPLICATE");
                    setPage(0);
                  }}
                >
                  <MenuItem value="ALL">Tất cả ({rows.length})</MenuItem>
                  <MenuItem value="NEW">Chỉ người mới ({newCount})</MenuItem>
                  <MenuItem value="DUPLICATE">Chỉ người trùng ({dupCount})</MenuItem>
                </Select>
              </FormControl>

              <TableContainer
                sx={{
                  maxHeight: 320,
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 2,
                }}
              >
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Mã NV</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Nhân viên</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                      <TableCell sx={{ fontWeight: 700 }} align="right">
                        Mức lương
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.map((r, idx) => (
                      <TableRow key={`${r.employeeCode}-${idx}`}>
                        <TableCell>{r.employeeCode}</TableCell>
                        <TableCell>{r.employeeName || "Tự lấy theo Mã NV"}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                            <Chip
                              size="small"
                              color={r.isDuplicateInMonth ? "warning" : "success"}
                              variant="outlined"
                              label={
                                r.isDuplicateInMonth
                                  ? `Trùng (Cũ: ${formatVnd(r.existingSalary ?? 0)})`
                                  : "Mới"
                              }
                            />
                            {r.isUnknownEmployee && (
                              <Chip size="small" color="error" variant="outlined" label="Ngoài DS NV" />
                            )}
                          </Stack>
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                          {formatVnd(r.salaryAmount)}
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
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleCloseDialog} disabled={submitting} color="inherit" size="small">
          Hủy
        </Button>
        <Button
          variant="contained"
          size="small"
          disabled={submitting || targetCount === 0}
          onClick={async () => {
            await onImportRows(rowsToSubmit, duplicateMode);
            setRows([]);
            onClose();
          }}
        >
          Lưu {targetCount} nhân viên vào tháng {month}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
