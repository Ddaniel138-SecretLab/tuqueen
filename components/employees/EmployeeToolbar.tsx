"use client";

import { ChangeEvent, useRef } from "react";
import {
  Box,
  Button,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  TextField,
} from "@mui/material";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import FilterAltOffIcon from "@mui/icons-material/FilterAltOff";
import { EmployeeStatusFilter } from "@/types/hr";

interface EmployeeToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  branchFilter: string;
  onBranchFilterChange: (value: string) => void;
  departmentFilter: string;
  onDepartmentFilterChange: (value: string) => void;
  statusFilter: EmployeeStatusFilter;
  onStatusFilterChange: (value: EmployeeStatusFilter) => void;
  branches: string[];
  departments: string[];
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onSelectExcelFile: (file: File) => void;
  onOpenCreateDialog: () => void;
  isReadingExcel: boolean;
  onOpenGlobalHistory: () => void;
}

export function EmployeeToolbar({
  searchQuery,
  onSearchChange,
  branchFilter,
  onBranchFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  statusFilter,
  onStatusFilterChange,
  branches,
  departments,
  hasActiveFilters,
  onResetFilters,
  onSelectExcelFile,
  onOpenCreateDialog,
  isReadingExcel,
  onOpenGlobalHistory,
}: EmployeeToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectExcelFile(file);
      e.target.value = "";
    }
  };

  return (
    <Box sx={{ mb: 2.5 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ mb: 2,
            justifyContent: "flex-end"
         }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          hidden
          onChange={handleFileChange}
        />
        <Button
          variant="outlined"
          startIcon={<UploadFileIcon />}
          disabled={isReadingExcel}
          onClick={() => fileInputRef.current?.click()}
        >
          {isReadingExcel ? "Đang đọc file..." : "Import Excel nhân viên"}
        </Button>
        <Button variant="outlined" startIcon={<HistoryRoundedIcon/>} onClick={onOpenGlobalHistory}>Lịch sử Backup</Button>
        <Button variant="contained" startIcon={<PersonAddIcon />} onClick={onOpenCreateDialog}>
          Thêm nhân viên
        </Button>
      </Stack>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
        <Grid container spacing={1.5} sx={{ alignItems: "center" }}>
          <Grid size={{ xs: 12, md: 3.5 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Tìm mã NV, họ tên, SĐT, STK..."
              value={searchQuery}
              onChange={(e: ChangeEvent<HTMLInputElement>) => onSearchChange(e.target.value)}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="filter-branch-label">Chi nhánh</InputLabel>
              <Select<string>
                labelId="filter-branch-label"
                label="Chi nhánh"
                value={branchFilter}
                onChange={(e: SelectChangeEvent<string>) => onBranchFilterChange(e.target.value)}
              >
                <MenuItem value="all">Tất cả chi nhánh</MenuItem>
                <MenuItem value="__UNASSIGNED__">(Chưa gán chi nhánh)</MenuItem>
                {branches.map((branch: string) => (
                  <MenuItem key={branch} value={branch}>
                    {branch}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="filter-department-label">Bộ phận</InputLabel>
              <Select<string>
                labelId="filter-department-label"
                label="Bộ phận"
                value={departmentFilter}
                onChange={(e: SelectChangeEvent<string>) =>
                  onDepartmentFilterChange(e.target.value)
                }
              >
                <MenuItem value="all">Tất cả bộ phận</MenuItem>
                <MenuItem value="__UNASSIGNED__">(Chưa gán bộ phận)</MenuItem>
                {departments.map((dept: string) => (
                  <MenuItem key={dept} value={dept}>
                    {dept}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="filter-status-label">Trạng thái</InputLabel>
              <Select<EmployeeStatusFilter>
                labelId="filter-status-label"
                label="Trạng thái"
                value={statusFilter}
                onChange={(e: SelectChangeEvent<EmployeeStatusFilter>) =>
                  onStatusFilterChange(e.target.value as EmployeeStatusFilter)
                }
              >
                <MenuItem value="active">Đang làm việc</MenuItem>
                <MenuItem value="resigned">Đã nghỉ việc</MenuItem>
                <MenuItem value="all">Tất cả trạng thái</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 1.5 }}>
            <Button
              fullWidth
              size="small"
              variant="text"
              disabled={!hasActiveFilters}
              startIcon={<FilterAltOffIcon />}
              onClick={onResetFilters}
            >
              Đặt lại
            </Button>
          </Grid>
        </Grid>
      </Paper>
    </Box>
  );
}