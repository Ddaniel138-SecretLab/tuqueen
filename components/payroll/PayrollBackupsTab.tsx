"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  TablePagination,
  TextField,
  Typography,
} from "@mui/material";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { IconButton } from "@mui/material";
import {
  SOFT_CARD_SX,
  SOFT_INPUT_SX,
  SOFT_SELECT_MENU_PROPS,
} from "@/components/common/payrollUiStyles";
import { DEFAULT_PAGE_SIZE } from "@/app/helpers/payroll-rules";
import { PayrollBackupRecord, PayrollBackupScope } from "@/types/hr";
import { PayrollConfirmDialog } from "@/components/payroll-rules/PayrollConfirmDialog";
import { BackupActionButton } from "./BackupActionButton";

interface PayrollBackupsTabProps {
  month: string;
  isLocked: boolean;
  backups: PayrollBackupRecord[];
  needsBackup: boolean;
  submitting: boolean;
  onCreateBackup: (scope: PayrollBackupScope) => Promise<void>;
  onRollbackBackup: (backup: PayrollBackupRecord) => Promise<void>;
}

const SCOPE_META: Record<
  PayrollBackupScope,
  { label: string; color: "primary" | "success" | "info" }
> = {
  COMMISSION: { label: "Hoa hồng", color: "primary" },
  SENIORITY: { label: "Thâm niên", color: "success" },
  FULL_PAYOUT: { label: "Tổng bảng lương", color: "info" },
};

export function PayrollBackupsTab({
  month,
  isLocked,
  backups,
  needsBackup,
  submitting,
  onCreateBackup,
  onRollbackBackup,
}: PayrollBackupsTabProps) {
  const [search, setSearch] = useState<string>("");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | PayrollBackupScope>("ALL");
  const [page, setPage] = useState<number>(0);
  const [rollbackTarget, setRollbackTarget] = useState<PayrollBackupRecord | null>(null);

  const filtered = backups.filter((b) => {
    if (scopeFilter !== "ALL" && b.scope !== scopeFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const scopeText = SCOPE_META[b.scope].label.toLowerCase();
    return (
      b.label.toLowerCase().includes(q) ||
      scopeText.includes(q) ||
      new Date(b.createdAt).toLocaleString("vi-VN").toLowerCase().includes(q)
    );
  });

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE) - 1));
  const paged = filtered.slice(
    safePage * DEFAULT_PAGE_SIZE,
    safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
  );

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
              Sao Lưu &amp; Khôi Phục Dữ Liệu Kỳ {month}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Hiển thị tối đa {DEFAULT_PAGE_SIZE} bản ghi/trang • Tự động sao lưu trước các thao tác
              ghi đè
            </Typography>
          </Box>

          <BackupActionButton
            label="Tạo bản sao lưu kỳ"
            needsBackup={needsBackup}
            disabled={submitting}
            onClick={() => void onCreateBackup("FULL_PAYOUT")}
          />
        </Stack>

        {isLocked && (
          <Alert severity="warning" sx={{ mb: 2, borderRadius: 2.5 }}>
            Kỳ {month} đang khóa sổ. Cần bấm <strong>Mở khóa kỳ</strong> ở thanh trên nếu muốn
            Rollback dữ liệu.
          </Alert>
        )}

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mb: 2 }}>
          <TextField
            size="small"
            placeholder="Tìm theo tên mốc, phạm vi, thời gian..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            sx={{ ...SOFT_INPUT_SX, minWidth: { sm: 290 } }}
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
            <InputLabel id="backup-scope-filter">Phạm vi sao lưu</InputLabel>
            <Select<"ALL" | PayrollBackupScope>
              labelId="backup-scope-filter"
              label="Phạm vi sao lưu"
              value={scopeFilter}
              MenuProps={SOFT_SELECT_MENU_PROPS}
              onChange={(e: SelectChangeEvent<"ALL" | PayrollBackupScope>) => {
                setScopeFilter(e.target.value as "ALL" | PayrollBackupScope);
                setPage(0);
              }}
            >
              <MenuItem value="ALL">Tất cả ({backups.length})</MenuItem>
              <MenuItem value="COMMISSION">Hoa hồng</MenuItem>
              <MenuItem value="SENIORITY">Thâm niên</MenuItem>
              <MenuItem value="FULL_PAYOUT">Tổng bảng lương</MenuItem>
            </Select>
          </FormControl>
        </Stack>

        {filtered.length === 0 ? (
          <Alert severity="info" sx={{ borderRadius: 2.5 }}>
            Chưa có bản sao lưu phù hợp cho kỳ {month}.
          </Alert>
        ) : (
          <>
            <Stack spacing={1.25}>
              {paged.map((item) => {
                const meta = SCOPE_META[item.scope];
                return (
                  <Box
                    key={item.id}
                    sx={{
                      p: 1.75,
                      borderRadius: 2.5,
                      border: "1px solid",
                      borderColor: "divider",
                      display: "flex",
                      flexDirection: { xs: "column", sm: "row" },
                      justifyContent: "space-between",
                      alignItems: { sm: "center" },
                      gap: 1.5,
                    }}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5, flexWrap: "wrap", gap: 0.5 }}>
                        <Chip size="small" color={meta.color} label={meta.label} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {item.label}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Thời gian: {new Date(item.createdAt).toLocaleString("vi-VN")} •{" "}
                        {item.recordCount} nhân viên
                      </Typography>
                    </Box>

                    <Button
                      variant="outlined"
                      color="warning"
                      size="small"
                      startIcon={<RestoreRoundedIcon />}
                      disabled={submitting || isLocked}
                      onClick={() => setRollbackTarget(item)}
                      sx={{ alignSelf: { xs: "flex-end", sm: "center" }, flexShrink: 0 }}
                    >
                      Khôi phục mốc này
                    </Button>
                  </Box>
                );
              })}
            </Stack>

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

      <PayrollConfirmDialog
        open={Boolean(rollbackTarget)}
        title="Xác nhận Rollback dữ liệu"
        description={
          rollbackTarget
            ? `Khôi phục dữ liệu ${SCOPE_META[rollbackTarget.scope].label} của kỳ ${month} về mốc "${rollbackTarget.label}"?`
            : ""
        }
        warningText="Hệ thống sẽ tự động sao lưu trạng thái hiện tại trước khi khôi phục."
        confirmLabel="Xác nhận Rollback"
        confirmColor="warning"
        submitting={submitting}
        onClose={() => setRollbackTarget(null)}
        onConfirm={async () => {
          if (!rollbackTarget) return;
          await onRollbackBackup(rollbackTarget);
          setRollbackTarget(null);
        }}
      />
    </Stack>
  );
}
