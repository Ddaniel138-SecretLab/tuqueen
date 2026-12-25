"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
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
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import { IconButton } from "@mui/material";
import {
  SOFT_CARD_SX,
  SOFT_INPUT_SX,
  SOFT_SELECT_MENU_PROPS,
} from "@/components/common/payrollUiStyles";
import {
  DEFAULT_PAGE_SIZE,
  formatIsoDateVi,
  formatVnd,
} from "@/app/helpers/payroll-rules";
import { Employee, MonthlyPayrollPayoutRecord } from "@/types/hr";
import { BackupActionButton } from "./BackupActionButton";

interface PayrollSeniorityTabProps {
  month: string;
  isLocked: boolean;
  payouts: MonthlyPayrollPayoutRecord[];
  employeesById: Record<string, Employee>;
  needsBackup: boolean;
  submitting: boolean;
  onRecalculatePeriod: () => Promise<void>;
  onCreateBackup: (scope: "SENIORITY") => Promise<void>;
  onOpenRollbackTab: () => void;
}

type SeniorityFilter = "ALL" | "HAS_BONUS" | "REJOINED" | "RESIGNED";

export function PayrollSeniorityTab({
  month,
  isLocked,
  payouts,
  employeesById,
  needsBackup,
  submitting,
  onRecalculatePeriod,
  onCreateBackup,
  onOpenRollbackTab,
}: PayrollSeniorityTabProps) {
  const [search, setSearch] = useState<string>("");
  const [filter, setFilter] = useState<SeniorityFilter>("ALL");
  const [page, setPage] = useState<number>(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payouts.filter((item) => {
      const emp = employeesById[item.employeeId];
      if (filter === "HAS_BONUS" && item.seniorityBonusAmount <= 0) return false;
      if (filter === "REJOINED" && !emp?.rejoinDate) return false;
      if (filter === "RESIGNED" && !emp?.isResigned) return false;
      if (!q) return true;
      return (
        item.employeeCode.toLowerCase().includes(q) ||
        item.employeeName.toLowerCase().includes(q) ||
        item.position.toLowerCase().includes(q)
      );
    });
  }, [payouts, employeesById, filter, search]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE) - 1));
  const paged = filtered.slice(
    safePage * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
  );

  const eligibleCount = filtered.filter((r) => r.seniorityBonusAmount > 0).length;
  const totalSeniorityBonus = filtered.reduce((s, r) => s + r.seniorityBonusAmount, 0);

  if (payouts.length === 0) {
    return (
      <Alert severity="info" sx={{ borderRadius: 3 }}>
        Chưa có dữ liệu bảng kê kỳ {month}. Hãy bấm <strong>Khởi tạo bảng kê</strong> ở thanh trên để
        tính thưởng thâm niên.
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
              Tính Thưởng Thâm Niên Theo Mốc Làm Việc
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Ưu tiên lấy ngày quay lại gần nhất (nếu có) làm mốc tính số tháng &amp; % thưởng theo lương cơ bản
            </Typography>
          </Box>

          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: "wrap", alignItems: "center" }}
          >
            <Button
              variant="contained"
              color="success"
              size="small"
              startIcon={<RefreshRoundedIcon />}
              disabled={submitting || isLocked}
              onClick={() => void onRecalculatePeriod()}
            >
              Cập nhật thâm niên
            </Button>
            <BackupActionButton
              label="Sao lưu Thâm niên"
              needsBackup={needsBackup}
              disabled={submitting}
              onClick={() => void onCreateBackup("SENIORITY")}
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
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#eff6ff" }}>
              <Typography variant="caption" color="text.secondary">
                Đạt bậc thưởng thâm niên
              </Typography>
              <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 700 }}>
                {eligibleCount} nhân viên
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f0fdf4" }}>
              <Typography variant="caption" color="text.secondary">
                Tổng thưởng thâm niên
              </Typography>
              <Typography variant="subtitle1" color="success.main" sx={{ fontWeight: 700 }}>
                {formatVnd(totalSeniorityBonus)}
              </Typography>
            </Box>
          </Grid>
        </Grid>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mb: 2 }}>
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

          <FormControl size="small" sx={{ ...SOFT_INPUT_SX, minWidth: 210 }}>
            <InputLabel id="seniority-filter-label">Nhóm nhân sự</InputLabel>
            <Select<SeniorityFilter>
              labelId="seniority-filter-label"
              label="Nhóm nhân sự"
              value={filter}
              MenuProps={SOFT_SELECT_MENU_PROPS}
              onChange={(e: SelectChangeEvent<SeniorityFilter>) => {
                setFilter(e.target.value as SeniorityFilter);
                setPage(0);
              }}
            >
              <MenuItem value="ALL">Tất cả ({payouts.length})</MenuItem>
              <MenuItem value="HAS_BONUS">Đạt bậc thưởng (&gt; 0đ)</MenuItem>
              <MenuItem value="REJOINED">Có ngày quay lại làm</MenuItem>
              <MenuItem value="RESIGNED">Đã nghỉ việc</MenuItem>
            </Select>
          </FormControl>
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
                      Lương CB: {formatVnd(row.baseSalarySnapshot)}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={row.appliedSeniorityTier ? "success" : "default"}
                    label={`${row.seniorityMonths} tháng`}
                  />
                </Stack>

                <Stack spacing={0.4}>
                  <Typography variant="caption" color="text.secondary">
                    Ngày vào: <strong>{formatIsoDateVi(emp?.joinDate)}</strong>
                    {emp?.rejoinDate ? (
                      <>
                        {" "}
                        • Quay lại: <strong>{formatIsoDateVi(emp.rejoinDate)}</strong>
                      </>
                    ) : null}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Bậc:{" "}
                    <strong>
                      {row.appliedSeniorityTier
                        ? `${row.appliedSeniorityTier.name} (${row.appliedSeniorityTier.bonusPercentBaseSalary}%)`
                        : "Chưa đạt bậc"}
                    </strong>
                  </Typography>
                  <Typography variant="body2" color="success.main" sx={{ fontWeight: 700 }}>
                    Thưởng thâm niên: {formatVnd(row.seniorityBonusAmount)}
                  </Typography>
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
                <TableCell sx={{ fontWeight: 700 }}>Mốc ngày làm</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Lương CB
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Thâm niên
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Bậc áp dụng</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Thưởng TN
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
                      <Typography variant="caption" sx={{ display: "block" }}>
                        Vào: {formatIsoDateVi(emp?.joinDate)}
                      </Typography>
                      {emp?.rejoinDate && (
                        <Chip
                          size="small"
                          color="info"
                          variant="outlined"
                          label={`Quay lại: ${formatIsoDateVi(emp.rejoinDate)}`}
                          sx={{ mt: 0.25, height: 20, fontSize: "0.7rem" }}
                        />
                      )}
                    </TableCell>
                    <TableCell align="right">{formatVnd(row.baseSalarySnapshot)}</TableCell>
                    <TableCell align="right">{row.seniorityMonths} tháng</TableCell>
                    <TableCell>
                      {row.appliedSeniorityTier ? (
                        <Chip
                          size="small"
                          color="success"
                          variant="outlined"
                          label={`${row.appliedSeniorityTier.name} (${row.appliedSeniorityTier.bonusPercentBaseSalary}%)`}
                        />
                      ) : (
                        <Typography variant="caption" color="text.disabled">
                          Chưa đạt bậc
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" color="success.main" sx={{ fontWeight: 700 }}>
                        {formatVnd(row.seniorityBonusAmount)}
                      </Typography>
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
    </Stack>
  );
}
