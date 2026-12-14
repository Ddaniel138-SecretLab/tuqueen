/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { ChangeEvent, SyntheticEvent, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { toIsoDate } from "@/app/helpers/date-and-workdays";
import { useEmployeeStatusSync } from "@/app/hooks/employees/useEmployeeStatusSync";
import { Employee, EmployeeUpsertPayload } from "@/types/hr";

interface EmployeeFormDialogProps {
  open: boolean;
  editingEmployee: Employee | null;
  submitting: boolean;
  branchOptions: string[];
  departmentOptions: string[];
  positionOptions: string[];
  unconfiguredPositions: string[];
  onClose: () => void;
  onSubmit: (payload: EmployeeUpsertPayload, id?: string) => Promise<void>;
}

interface FieldDiffRow {
  key: keyof EmployeeUpsertPayload;
  label: string;
  oldValue: string;
  newValue: string;
  isFormulaCritical: boolean;
}

const FORMULA_CRITICAL_KEYS = new Set<keyof EmployeeUpsertPayload>([
  "baseSalary",
  "position",
  "joinDate",
  "branchJoinDate",
  "officialJoinDate",
  "leaveDate",
  "rejoinDate",
  "isResigned",
]);

const FIELD_LABELS: Array<{ key: keyof EmployeeUpsertPayload; label: string }> = [
  { key: "employeeCode", label: "Mã nhân viên" },
  { key: "fullName", label: "Họ và tên" },
  { key: "branch", label: "Chi nhánh" },
  { key: "department", label: "Bộ phận" },
  { key: "position", label: "Chức vụ" },
  { key: "level", label: "Cấp bậc" },
  { key: "baseSalary", label: "Lương cơ bản" },
  { key: "bankName", label: "Ngân hàng" },
  { key: "bankAccountNumber", label: "Số tài khoản" },
  { key: "joinDate", label: "Ngày gia nhập" },
  { key: "officialJoinDate", label: "Ngày chính thức" },
  { key: "leaveDate", label: "Ngày nghỉ việc" },
  { key: "rejoinDate", label: "Ngày gia nhập lại" },
  { key: "isResigned", label: "Trạng thái nghỉ việc" },
];

const EMPTY_FORM: EmployeeUpsertPayload = {
  employeeCode: "",
  fullName: "",
  email: null,
  phone: null,
  branch: null,
  department: null,
  position: "Nhân viên (일반 직원)",
  level: null,
  joinDate: "",
  branchJoinDate: null,
  officialJoinDate: null,
  baseSalary: 0,
  bankName: "MBBank",
  bankAccountNumber: "",
  leaveDate: null,
  rejoinDate: null,
  leaveReason: null,
  isResigned: false,
};

function formatDisplayValue(key: keyof EmployeeUpsertPayload, val: unknown): string {
  if (val === null || val === undefined || val === "") return "(Trống)";
  if (key === "baseSalary") return `${Number(val).toLocaleString("vi-VN")} đ`;
  if (key === "isResigned") return val ? "Đã nghỉ việc" : "Đang làm việc";
  return String(val);
}

export function EmployeeFormDialog({
  open,
  editingEmployee,
  submitting,
  branchOptions,
  departmentOptions,
  positionOptions,
  unconfiguredPositions,
  onClose,
  onSubmit,
}: EmployeeFormDialogProps) {
  const [form, setForm] = useState<EmployeeUpsertPayload>(EMPTY_FORM);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const { syncStatusOnFieldChange } = useEmployeeStatusSync();

  useEffect(() => {
    setConfirmOpen(false);
    if (editingEmployee) {
      const { id: _id, updatedAt: _updatedAt, ...rest } = editingEmployee;
      setForm(rest);
    } else if (open) {
      setForm({ ...EMPTY_FORM, joinDate: toIsoDate(new Date()) });
    }
  }, [editingEmployee, open]);

  const diffRows = useMemo<FieldDiffRow[]>(() => {
    if (!editingEmployee) {
      return FIELD_LABELS.filter(({ key }) => {
        const val = form[key];
        return val !== null && val !== undefined && val !== "" && val !== false;
      }).map(({ key, label }) => ({
        key,
        label,
        oldValue: "—",
        newValue: formatDisplayValue(key, form[key]),
        isFormulaCritical: FORMULA_CRITICAL_KEYS.has(key),
      }));
    }

    return FIELD_LABELS.filter(({ key }) => {
      const prevVal = editingEmployee[key] ?? null;
      const nextVal = form[key] ?? null;
      return prevVal !== nextVal;
    }).map(({ key, label }) => ({
      key,
      label,
      oldValue: formatDisplayValue(key, editingEmployee[key]),
      newValue: formatDisplayValue(key, form[key]),
      isFormulaCritical: FORMULA_CRITICAL_KEYS.has(key),
    }));
  }, [editingEmployee, form]);

  const hasCriticalChanges = useMemo(
    () => diffRows.some((row) => row.isFormulaCritical),
    [diffRows]
  );

  const trimmedPosition = form.position.trim();
  const isPositionUnconfigured =
    Boolean(trimmedPosition) &&
    unconfiguredPositions.some(
      (p: string) => p.trim().toLowerCase() === trimmedPosition.toLowerCase()
    );

  const handleFinalSave = async () => {
    await onSubmit(form, editingEmployee?.id);
    setConfirmOpen(false);
    onClose();
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingEmployee
            ? `Cập nhật nhân viên ${editingEmployee.employeeCode}`
            : "Thêm nhân viên mới"}
        </DialogTitle>

        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Mã nhân viên *"
                value={form.employeeCode}
                disabled={Boolean(editingEmployee)}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, employeeCode: e.target.value.toUpperCase() })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 8 }}>
              <TextField
                fullWidth
                size="small"
                label="Họ tên nhân viên *"
                value={form.fullName}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, fullName: e.target.value })
                }
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                freeSolo
                options={branchOptions}
                value={form.branch || ""}
                onInputChange={(_event: SyntheticEvent, value: string) =>
                  setForm({ ...form, branch: value || null })
                }
                renderInput={(params) => <TextField {...params} size="small" label="Chi nhánh" />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                freeSolo
                options={departmentOptions}
                value={form.department || ""}
                onInputChange={(_event: SyntheticEvent, value: string) =>
                  setForm({ ...form, department: value || null })
                }
                renderInput={(params) => <TextField {...params} size="small" label="Bộ phận" />}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Autocomplete
                freeSolo
                options={positionOptions}
                value={form.position}
                onInputChange={(_event: SyntheticEvent, value: string) =>
                  setForm({ ...form, position: value })
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    label="Chức vụ *"
                    error={isPositionUnconfigured}
                    helperText={
                      isPositionUnconfigured
                        ? "Chức vụ này chưa có khung hoa hồng (sẽ tạm tính 0đ)."
                        : "Chọn theo danh sách để khớp khung hoa hồng."
                    }
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Lương cơ bản (tính thâm niên) *"
                value={form.baseSalary}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, baseSalary: Number(e.target.value || 0) })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Ngân hàng *"
                value={form.bankName}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, bankName: e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Số tài khoản ngân hàng *"
                value={form.bankAccountNumber}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, bankAccountNumber: e.target.value })
                }
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Ngày gia nhập công ty *"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.joinDate}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, joinDate: e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Nghỉ ngày"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.leaveDate || ""}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm((prev) =>
                    syncStatusOnFieldChange(prev, "leaveDate", e.target.value || null)
                  )
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Ngày gia nhập lại gần nhất"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.rejoinDate || ""}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setForm((prev) =>
                    syncStatusOnFieldChange(prev, "rejoinDate", e.target.value || null)
                  )
                }
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.isResigned}
                    onChange={(_e: ChangeEvent<HTMLInputElement>, checked: boolean) =>
                      setForm((prev) => syncStatusOnFieldChange(prev, "isResigned", checked))
                    }
                  />
                }
                label="Đã nghỉ việc (Tự bỏ tích nếu nhập Ngày gia nhập lại mới hơn)"
              />
              {form.rejoinDate && !form.isResigned && (
                <Typography variant="caption" color="primary" sx={{ display: "block" }}>
                  Mốc tính thâm niên hiện tại: {form.rejoinDate} (tính từ ngày quay lại làm việc).
                </Typography>
              )}
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            variant="contained"
            disabled={submitting || (Boolean(editingEmployee) && diffRows.length === 0)}
            onClick={() => setConfirmOpen(true)}
          >
            {editingEmployee ? "Kiểm tra & Lưu thay đổi" : "Kiểm tra & Thêm mới"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingEmployee
            ? `Xác nhận cập nhật hồ sơ (${form.employeeCode})`
            : `Xác nhận thêm nhân viên (${form.employeeCode})`}
        </DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            {hasCriticalChanges && (
              <Alert severity="warning">
                Thao tác này có thay đổi các trường{" "}
                <strong>ảnh hưởng trực tiếp đến công thức tính lương / thâm niên / hoa hồng</strong>.
                Bản sao lưu trạng thái cũ sẽ tự động được lưu lại để hoàn tác nếu cần.
              </Alert>
            )}

            <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: "action.hover" }}>
                    <TableCell sx={{ fontWeight: 700 }}>Trường dữ liệu</TableCell>
                    {editingEmployee && <TableCell sx={{ fontWeight: 700 }}>Giá trị cũ</TableCell>}
                    <TableCell sx={{ fontWeight: 700 }}>Giá trị mới</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {diffRows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                          <Typography variant="body2">{row.label}</Typography>
                          {row.isFormulaCritical && (
                            <Chip label="Công thức" size="small" color="warning" variant="outlined" />
                          )}
                        </Stack>
                      </TableCell>
                      {editingEmployee && (
                        <TableCell>
                          <Typography variant="body2" color="text.secondary">
                            {row.oldValue}
                          </Typography>
                        </TableCell>
                      )}
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {row.newValue}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setConfirmOpen(false)} disabled={submitting}>
            Quay lại chỉnh sửa
          </Button>
          <Button
            variant="contained"
            disabled={submitting}
            onClick={() => void handleFinalSave()}
          >
            {submitting ? "Đang lưu..." : "Xác nhận lưu vào hệ thống"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}