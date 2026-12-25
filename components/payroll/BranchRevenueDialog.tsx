"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import { formatVnd } from "@/app/helpers/payroll-rules";
import { resolveBranchRevenue } from "@/app/helpers/commission/revenue-source";
import { MonthlyRevenueInput } from "@/types/hr";

interface BranchRevenueDialogProps {
  open: boolean;
  month: string;
  branches: string[];
  initialRevenues: MonthlyRevenueInput | null;
  submitting: boolean;
  onClose: () => void;
  onSave: (revenues: MonthlyRevenueInput) => Promise<void>;
}

export function BranchRevenueDialog({
  open,
  month,
  branches,
  initialRevenues,
  submitting,
  onClose,
  onSave,
}: BranchRevenueDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [search, setSearch] = useState<string>("");
  const [branchRevenueInputs, setBranchRevenueInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      branches.map((b) => [
        b,
        String(initialRevenues ? resolveBranchRevenue(b, initialRevenues) : 0),
      ])
    )
  );
  const [companyOverride, setCompanyOverride] = useState<string>(
    initialRevenues?.companyTotalRevenueOverride !== null &&
      initialRevenues?.companyTotalRevenueOverride !== undefined
      ? String(initialRevenues.companyTotalRevenueOverride)
      : ""
  );

  const branchRevenues = Object.fromEntries(
    branches.map((b) => [b, Math.max(0, Math.round(Number(branchRevenueInputs[b] ?? 0)) || 0)])
  );

  const filteredBranches = branches.filter((b) =>
    b.toLowerCase().includes(search.trim().toLowerCase())
  );

  const branchesSum = branches.reduce(
    (sum, b) => sum + Math.max(0, Number(branchRevenues[b] ?? 0)),
    0
  );

  const handleSave = async () => {
    await onSave({
      yearMonth: month,
      branchRevenues,
      companyTotalRevenueOverride:
        companyOverride.trim() === "" ? null : Math.max(0, Math.round(Number(companyOverride))),
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={isMobile}
      slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3.5 } } }}
    >
      <DialogTitle
        component="div"
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid",
          borderColor: "divider",
          py: 1.5,
        }}
      >
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Doanh Thu Chi Nhánh &amp; Công Ty ({month})
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Tổng doanh thu các chi nhánh: <strong>{formatVnd(branchesSum)}</strong>
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={submitting} aria-label="Đóng">
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 2 }}>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <TextField
            fullWidth
            size="small"
            type="number"
            label="Tổng doanh thu Toàn công ty (Để trống = tự cộng các chi nhánh)"
            value={companyOverride}
            onChange={(e) => setCompanyOverride(e.target.value)}
            helperText={
              companyOverride.trim() !== ""
                ? `Đang ghi đè tổng công ty: ${formatVnd(Number(companyOverride) || 0)}`
                : `Tự động cộng từ ${branches.length} chi nhánh: ${formatVnd(branchesSum)}`
            }
            slotProps={{
              htmlInput: { min: 0, step: 1000000 },
              input: { endAdornment: <InputAdornment position="end">đ</InputAdornment> },
            }}
          />

          {branches.length === 0 ? (
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              Chưa có chi nhánh nào trong danh sách nhân viên.
            </Alert>
          ) : (
            <>
              <TextField
                fullWidth
                size="small"
                placeholder={`Tìm nhanh trong ${branches.length} chi nhánh...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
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

              <Box
                sx={{
                  maxHeight: { xs: "50vh", sm: 320 },
                  overflowY: "auto",
                  pr: 0.5,
                }}
              >
                <Stack spacing={1.25}>
                  {filteredBranches.map((branch) => {
                    const val = branchRevenues[branch] ?? 0;
                    const rawInputVal = branchRevenueInputs[branch] ?? String(val);
                    return (
                      <Stack
                        key={branch}
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1}
                        sx={{
                          p: 1.25,
                          borderRadius: 2,
                          bgcolor: "#f8fafc",
                          border: "1px solid",
                          borderColor: "divider",
                          alignItems: { sm: "center" },
                          justifyContent: "space-between",
                        }}
                      >
                        <Box sx={{ minWidth: 140 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {branch}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatVnd(val)}
                          </Typography>
                        </Box>

                        <TextField
                          size="small"
                          type="number"
                          value={rawInputVal}
                          onChange={(e) =>
                            setBranchRevenueInputs((prev) => ({
                              ...prev,
                              [branch]: e.target.value,
                            }))
                          }
                          sx={{ width: { xs: "100%", sm: 220 }, bgcolor: "background.paper" }}
                          slotProps={{
                            htmlInput: { min: 0, step: 1000000 },
                            input: {
                              endAdornment: <InputAdornment position="end">đ</InputAdornment>,
                            },
                          }}
                        />
                      </Stack>
                    );
                  })}
                </Stack>
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid", borderColor: "divider" }}>
        <Button onClick={onClose} disabled={submitting} color="inherit" size="small">
          Hủy
        </Button>
        <Button
          variant="contained"
          size="small"
          startIcon={<SaveRoundedIcon />}
          disabled={submitting}
          onClick={() => void handleSave()}
        >
          Lưu &amp; Tính lại hoa hồng
        </Button>
      </DialogActions>
    </Dialog>
  );
}
