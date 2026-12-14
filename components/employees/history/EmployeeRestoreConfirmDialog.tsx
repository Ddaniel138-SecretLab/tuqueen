"use client";

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import { EmployeeAuditLog } from "@/types/hr";

interface EmployeeRestoreConfirmDialogProps {
  log: EmployeeAuditLog | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function EmployeeRestoreConfirmDialog({
  log,
  submitting,
  onClose,
  onConfirm,
}: EmployeeRestoreConfirmDialogProps) {
  return (
    <Dialog open={Boolean(log)} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Xác nhận khôi phục bản sao lưu</DialogTitle>

      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Typography variant="body2">
            Bạn có chắc muốn khôi phục hồ sơ{" "}
            <strong>
              {log?.employeeCode} — {log?.fullName}
            </strong>{" "}
            về đúng trạng thái trước thời điểm{" "}
            <strong>{log ? new Date(log.createdAt).toLocaleString("vi-VN") : ""}</strong>?
          </Typography>

          <Alert severity="info" sx={{ py: 0.5 }}>
            Thao tác khôi phục này cũng sẽ được lưu thêm thành một mốc lịch sử mới để đảm bảo
            không bao giờ mất dấu dữ liệu.
          </Alert>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button onClick={onClose} disabled={submitting} color="inherit">
          Hủy
        </Button>
        <Button
          variant="contained"
          startIcon={<RestoreRoundedIcon />}
          disabled={submitting}
          onClick={() => void onConfirm()}
        >
          {submitting ? "Đang khôi phục..." : "Xác nhận khôi phục"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}