/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import {
  Chip,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import {
  calculateSeniorityMonths,
  DEFAULT_PAYROLL_POLICY,
  getTodayIsoDate,
  resolveEmployeeSeniorityStartDate,
} from "@/app/helpers/payroll-rules";
import { Employee, PayrollPolicySettings } from "@/types/hr";

interface EmployeeTableProps {
  employees: Employee[];
  policy?: PayrollPolicySettings;
  onEdit: (employee: Employee) => void;
  onSoftDelete: (employee: Employee) => void;
  onViewHistory: (emp: Employee) => void;
}

export function EmployeeTable({
  employees,
  policy = DEFAULT_PAYROLL_POLICY,
  onEdit,
  onSoftDelete,
  onViewHistory,
}: EmployeeTableProps) {
  const [todayIso, setTodayIso] = useState<string>("");

  useEffect(() => {
    setTodayIso(getTodayIsoDate());
  }, []);

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Mã NV</TableCell>
            <TableCell>Họ tên</TableCell>
            <TableCell>Chi nhánh / Bộ phận</TableCell>
            <TableCell>Chức vụ</TableCell>
            <TableCell align="right">Lương cơ bản</TableCell>
            <TableCell>Ngân hàng / STK</TableCell>
            <TableCell>Mốc thâm niên</TableCell>
            <TableCell>Trạng thái</TableCell>
            <TableCell align="right">Thao tác</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {employees.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                <Typography variant="body2" color="text.secondary">
                  Chưa có dữ liệu nhân viên phù hợp.
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            employees.map((emp: Employee) => {
              const startIso = resolveEmployeeSeniorityStartDate(emp, policy);
              const tenureMonths =
                emp.isResigned || !todayIso
                  ? 0
                  : calculateSeniorityMonths(emp, policy, todayIso);

              return (
                <TableRow key={emp.id} hover sx={{ opacity: emp.isResigned ? 0.65 : 1 }}>
                  <TableCell sx={{ fontWeight: 600 }}>{emp.employeeCode}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {emp.fullName}
                    </Typography>
                    {emp.phone && (
                      <Typography variant="caption" color="text.secondary">
                        {emp.phone}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{emp.branch || "-"}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {emp.department || "-"}
                    </Typography>
                  </TableCell>
                  <TableCell>{emp.position}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 500 }}>
                    {emp.baseSalary.toLocaleString("vi-VN")} đ
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{emp.bankName}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {emp.bankAccountNumber}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {emp.rejoinDate && policy.seniorityRejoinPolicy === "rejoin_reset"
                        ? `Quay lại: ${emp.rejoinDate}`
                        : `Mốc: ${startIso}`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {emp.isResigned
                        ? `Nghỉ: ${emp.leaveDate || "-"}`
                        : `Hiện tại: ${tenureMonths} tháng`}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={emp.isResigned ? "Đã nghỉ" : "Đang làm việc"}
                      color={emp.isResigned ? "default" : "success"}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Lịch sử thay đổi & Khôi phục">
                      <IconButton size="small" onClick={() => onViewHistory(emp)}>
                        <HistoryRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Chỉnh sửa hồ sơ">
                      <IconButton size="small" onClick={() => onEdit(emp)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {!emp.isResigned && (
                      <Tooltip title="Đánh dấu nghỉ việc (Xóa mềm)">
                        <IconButton size="small" color="error" onClick={() => onSoftDelete(emp)}>
                          <PersonOffIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}