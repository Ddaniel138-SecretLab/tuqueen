"use client";

import { ChangeEvent } from "react";
import {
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
  TextField,
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import FilterAltOffRoundedIcon from "@mui/icons-material/FilterAltOffRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import { toIsoDate } from "@/app/helpers/date-and-workdays";
import { EmployeeAuditAction } from "@/types/hr";

interface EmployeeHistoryFilterBarProps {
  hasTargetEmployee: boolean;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  dateFilter: string;
  onDateFilterChange: (value: string) => void;
  timeFrom: string;
  onTimeFromChange: (value: string) => void;
  timeTo: string;
  onTimeToChange: (value: string) => void;
  actionFilter: EmployeeAuditAction | "all";
  onActionFilterChange: (value: EmployeeAuditAction | "all") => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

const TIME_PRESETS = [
  { label: "Sáng (08:00 - 12:00)", from: "08:00", to: "12:00" },
  { label: "Chiều (13:00 - 18:00)", from: "13:00", to: "18:00" },
  { label: "Tối (18:00 - 23:59)", from: "18:00", to: "23:59" },
] as const;

export function EmployeeHistoryFilterBar({
  hasTargetEmployee,
  searchInput,
  onSearchInputChange,
  dateFilter,
  onDateFilterChange,
  timeFrom,
  onTimeFromChange,
  timeTo,
  onTimeToChange,
  actionFilter,
  onActionFilterChange,
  hasActiveFilters,
  onResetFilters,
}: EmployeeHistoryFilterBarProps) {
  const todayStr = toIsoDate(new Date());
  const isTodaySelected = dateFilter === todayStr;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 2 },
        mb: 2,
        borderRadius: 3,
        bgcolor: "background.paper",
        borderColor: "divider",
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
      }}
    >
      <Grid container spacing={1.5} sx={{ alignItems: "center" }}>
        {!hasTargetEmployee && (
          <Grid size={{ xs: 12, sm: 6, md: 3.5 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Mã NV hoặc họ tên..."
              value={searchInput}
              onChange={(e: ChangeEvent<HTMLInputElement>) => onSearchInputChange(e.target.value)}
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
          </Grid>
        )}

        <Grid size={{ xs: 12, sm: 6, md: hasTargetEmployee ? 4 : 2.5 }}>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="Ngày thao tác"
            slotProps={{ inputLabel: { shrink: true } }}
            value={dateFilter}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onDateFilterChange(e.target.value)}
          />
        </Grid>

        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            fullWidth
            size="small"
            type="time"
            label="Từ giờ"
            slotProps={{ inputLabel: { shrink: true } }}
            value={timeFrom}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onTimeFromChange(e.target.value)}
          />
        </Grid>

        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            fullWidth
            size="small"
            type="time"
            label="Đến giờ"
            slotProps={{ inputLabel: { shrink: true } }}
            value={timeTo}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onTimeToChange(e.target.value)}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: hasTargetEmployee ? 4 : 2 }}>
          <FormControl fullWidth size="small">
            <InputLabel id="history-action-filter-label">Thao tác</InputLabel>
            <Select<EmployeeAuditAction | "all">
              labelId="history-action-filter-label"
              label="Thao tác"
              value={actionFilter}
              onChange={(e: SelectChangeEvent<EmployeeAuditAction | "all">) =>
                onActionFilterChange(e.target.value as EmployeeAuditAction | "all")
              }
            >
              <MenuItem value="all">Tất cả</MenuItem>
              <MenuItem value="UPDATE">Chỉnh sửa</MenuItem>
              <MenuItem value="SOFT_DELETE">Nghỉ việc</MenuItem>
              <MenuItem value="BATCH_IMPORT">Import Excel</MenuItem>
              <MenuItem value="RESTORE">Khôi phục</MenuItem>
              <MenuItem value="CREATE">Tạo mới</MenuItem>
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        sx={{
          mt: 1.5,
          pt: 1.25,
          borderTop: "1px dashed",
          borderColor: "divider",
          justifyContent: "space-between",
          alignItems: { xs: "stretch", sm: "center" },
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            overflowX: "auto",
            pb: { xs: 0.5, sm: 0 },
            "&::-webkit-scrollbar": { height: 4 },
          }}
        >
          <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", flexShrink: 0 }}>
            <AccessTimeRoundedIcon sx={{ fontSize: 15, color: "text.secondary" }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Nhanh:
            </Typography>
          </Stack>

          <Chip
            size="small"
            label="Hôm nay"
            variant={isTodaySelected ? "filled" : "outlined"}
            color={isTodaySelected ? "primary" : "default"}
            onClick={() => onDateFilterChange(isTodaySelected ? "" : todayStr)}
            sx={{ flexShrink: 0 }}
          />

          {TIME_PRESETS.map((preset) => {
            const active = timeFrom === preset.from && timeTo === preset.to;
            return (
              <Chip
                key={preset.label}
                size="small"
                label={preset.label}
                variant={active ? "filled" : "outlined"}
                color={active ? "primary" : "default"}
                onClick={() => {
                  if (active) {
                    onTimeFromChange("");
                    onTimeToChange("");
                  } else {
                    onTimeFromChange(preset.from);
                    onTimeToChange(preset.to);
                  }
                }}
                sx={{ flexShrink: 0 }}
              />
            );
          })}
        </Box>

        {hasActiveFilters && (
          <Button
            size="small"
            color="inherit"
            variant="text"
            startIcon={<FilterAltOffRoundedIcon />}
            onClick={onResetFilters}
            sx={{ alignSelf: { xs: "flex-end", sm: "center" }, flexShrink: 0 }}
          >
            Đặt lại bộ lọc
          </Button>
        )}
      </Stack>
    </Paper>
  );
}