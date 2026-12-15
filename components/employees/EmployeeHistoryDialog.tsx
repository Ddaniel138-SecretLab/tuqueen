/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  MenuItem,
  Pagination,
  Select,
  SelectChangeEvent,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import {
  Employee,
  EmployeeAuditAction,
  EmployeeAuditLog,
  EmployeeHistoryQuery,
  EmployeeHistoryResponse,
  PaginationMeta,
} from "@/types/hr";
import { EmployeeHistoryFilterBar } from "./history/EmployeeHistoryFilterBar";
import { EmployeeHistoryLogCard } from "./history/EmployeeHistoryLogCard";
import { EmployeeRestoreConfirmDialog } from "./history/EmployeeRestoreConfirmDialog";

interface EmployeeHistoryDialogProps {
  open: boolean;
  targetEmployee: Employee | null;
  submitting: boolean;
  fetchHistory: (
    employeeId: string,
    query?: EmployeeHistoryQuery,
  ) => Promise<EmployeeHistoryResponse>;
  onRestore: (
    employeeId: string,
    auditLogId: string,
    targetState: "before" | "after",
  ) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_LIMIT = 10;

export function EmployeeHistoryDialog({
  open,
  targetEmployee,
  submitting,
  fetchHistory,
  onRestore,
  onClose,
}: EmployeeHistoryDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [logs, setLogs] = useState<EmployeeAuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [confirmRestoreLog, setConfirmRestoreLog] =
    useState<EmployeeAuditLog | null>(null);

  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [timeFrom, setTimeFrom] = useState<string>("");
  const [timeTo, setTimeTo] = useState<string>("");
  const [actionFilter, setActionFilter] = useState<EmployeeAuditAction | "all">(
    "all",
  );
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(DEFAULT_LIMIT);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: DEFAULT_LIMIT,
    totalItems: 0,
    totalPages: 1,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (open) {
      setConfirmRestoreLog(null);
      setSearchInput("");
      setDebouncedSearch("");
      setDateFilter("");
      setTimeFrom("");
      setTimeTo("");
      setActionFilter("all");
      setPage(1);
      setLimit(DEFAULT_LIMIT);
    }
  }, [open, targetEmployee]);

  const loadLogs = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const targetId = targetEmployee ? targetEmployee.id : "all";
      const data = await fetchHistory(targetId, {
        search: targetEmployee ? undefined : debouncedSearch,
        date: dateFilter || undefined,
        timeFrom: timeFrom || undefined,
        timeTo: timeTo || undefined,
        action: actionFilter,
        page,
        limit,
      });
      setLogs(data.logs);
      setPagination(data.pagination);
    } finally {
      setLoading(false);
    }
  }, [
    open,
    targetEmployee,
    fetchHistory,
    debouncedSearch,
    dateFilter,
    timeFrom,
    timeTo,
    actionFilter,
    page,
    limit,
  ]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleConfirmRestore = async () => {
    if (!confirmRestoreLog) return;
    await onRestore(
      confirmRestoreLog.employeeId,
      confirmRestoreLog.id,
      "before",
    );
    setConfirmRestoreLog(null);
    await loadLogs();
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(dateFilter) ||
    Boolean(timeFrom) ||
    Boolean(timeTo) ||
    actionFilter !== "all";

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setDateFilter("");
    setTimeFrom("");
    setTimeTo("");
    setActionFilter("all");
    setPage(1);
  };

  const handleLimitChange = (e: SelectChangeEvent<string>) => {
    setLimit(Number(e.target.value));
    setPage(1);
  };

  const totalPages = Math.max(1, pagination.totalPages);

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
        slotProps={{
          paper: {
            sx: {
              borderRadius: isMobile ? 0 : 3.5,
              overflow: "hidden",
            },
          },
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            bgcolor: "grey.50",
            borderBottom: "1px solid",
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: "primary.main",
                color: "primary.contrastText",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <HistoryRoundedIcon fontSize="small" />
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle1"
                component="h2"
                sx={{ fontWeight: 700, lineHeight: 1.3 }}
                noWrap
              >
                {targetEmployee
                  ? `${targetEmployee.employeeCode} — ${targetEmployee.fullName}`
                  : "Lịch sử sao lưu & Khôi phục"}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }} noWrap>
                {targetEmployee
                  ? "Nhật ký thay đổi hồ sơ nhân viên"
                  : "Theo dõi & hoàn tác dữ liệu toàn bộ nhân viên"}
              </Typography>
            </Box>
          </Stack>

          <IconButton onClick={onClose} size="small" aria-label="Đóng">
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent
          dividers
          sx={{
            px: { xs: 1.75, sm: 3 },
            py: { xs: 2, sm: 2.5 },
            bgcolor: "#f8fafc",
          }}
        >
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>
            Mọi thao tác sửa, xóa mềm hoặc import Excel đều lưu lại bản chụp
            nguyên trạng trước đó. Nhấn{" "}
            <strong>Hoàn tác về trước thay đổi này</strong> để khôi phục chính
            xác ngày gia nhập, lương cơ bản, chức vụ và trạng thái làm việc.
          </Alert>

          <EmployeeHistoryFilterBar
            hasTargetEmployee={Boolean(targetEmployee)}
            searchInput={searchInput}
            onSearchInputChange={setSearchInput}
            dateFilter={dateFilter}
            onDateFilterChange={(val: string) => {
              setDateFilter(val);
              setPage(1);
            }}
            timeFrom={timeFrom}
            onTimeFromChange={(val: string) => {
              setTimeFrom(val);
              setPage(1);
            }}
            timeTo={timeTo}
            onTimeToChange={(val: string) => {
              setTimeTo(val);
              setPage(1);
            }}
            actionFilter={actionFilter}
            onActionFilterChange={(val: EmployeeAuditAction | "all") => {
              setActionFilter(val);
              setPage(1);
            }}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
          />

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress />
            </Box>
          ) : logs.length === 0 ? (
            <Box
              sx={{
                py: 5,
                px: 2,
                textAlign: "center",
                bgcolor: "background.paper",
                borderRadius: 3,
                border: "1px dashed",
                borderColor: "divider",
              }}
            >
              <Typography variant="body2" color="text.secondary">
                Không tìm thấy bản sao lưu nào khớp với điều kiện tìm kiếm.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.5}>
              {logs.map((log) => (
                <EmployeeHistoryLogCard
                  key={log.id}
                  log={log}
                  submitting={submitting}
                  onRequestRestore={setConfirmRestoreLog}
                />
              ))}
            </Stack>
          )}
        </DialogContent>

        <DialogActions
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.5,
            bgcolor: "background.paper",
            borderTop: "1px solid",
            borderColor: "divider",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "stretch", sm: "center" },
            justifyContent: "space-between",
            gap: 1.25,
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.25}
            sx={{
              alignItems: { xs: "stretch", sm: "center" },
              justifyContent: { xs: "space-between", sm: "flex-start" },
              flexWrap: "wrap",
            }}
          >
            <Stack
              direction="row"
              spacing={1.25}
              sx={{ alignItems: "center", justifyContent: "space-between" }}
            >
              <Typography variant="caption" color="text.secondary">
                Tổng <strong>{pagination.totalItems}</strong> bản ghi • Trang{" "}
                <strong>{page}</strong> / <strong>{totalPages}</strong>
              </Typography>

              <FormControl size="small" sx={{ minWidth: 108 }}>
                <Select<string>
                  value={String(limit)}
                  onChange={handleLimitChange}
                  disabled={loading}
                >
                  <MenuItem value="10">10 / trang</MenuItem>
                  <MenuItem value="15">15 / trang</MenuItem>
                  <MenuItem value="20">20 / trang</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            {pagination.totalItems > 0 && (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: { xs: "center", sm: "flex-start" },
                }}
              >
                <Pagination
                  size="small"
                  color="primary"
                  shape="rounded"
                  siblingCount={isMobile ? 0 : 1}
                  boundaryCount={isMobile ? 1 : 1}
                  count={totalPages}
                  page={page}
                  onChange={(_, val: number) => setPage(val)}
                  disabled={loading}
                />
              </Box>
            )}
          </Stack>

          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            Đóng
          </Button>
        </DialogActions>
      </Dialog>

      <EmployeeRestoreConfirmDialog
        log={confirmRestoreLog}
        submitting={submitting}
        onClose={() => setConfirmRestoreLog(null)}
        onConfirm={handleConfirmRestore}
      />
    </>
  );
}
