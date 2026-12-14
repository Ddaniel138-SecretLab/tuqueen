/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { ChangeEvent, useEffect, useState } from "react";
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import { toIsoDate } from "@/app/helpers/date-and-workdays";
import { Employee } from "@/types/hr";

interface EmployeeSoftDeleteDialogProps {
    employee: Employee | null;
    submitting: boolean;
    onClose: () => void;
    onConfirm: (employee: Employee, payload: { leaveDate: string; leaveReason: string }) => Promise<void>;
}

export function EmployeeSoftDeleteDialog({
    employee,
    submitting,
    onClose,
    onConfirm,
}: EmployeeSoftDeleteDialogProps) {
    const [leaveDate, setLeaveDate] = useState<string>("");
    const [leaveReason, setLeaveReason] = useState<string>("");

    useEffect(() => {
        if (employee) {
            setLeaveDate(employee.leaveDate || toIsoDate(new Date()));
            setLeaveReason(employee.leaveReason || "");
        }
    }, [employee]);

    if (!employee) return null;

    const handleConfirm = async () => {
        await onConfirm(employee, { leaveDate, leaveReason });
        onClose();
    };

    return (
        <Dialog open={Boolean(employee)} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 700, color: "error.main" }}>
                Xác nhận đánh dấu nhân viên nghỉ việc
            </DialogTitle>

            <DialogContent dividers>
                <Stack spacing={2}>
                    <Typography variant="body2">
                        Bạn đang thực hiện chuyển trạng thái <strong>Đã nghỉ việc</strong> cho nhân viên{" "}
                        <strong>
                            {employee.employeeCode} — {employee.fullName}
                        </strong>{" "}
                        (Ngày gia nhập: <strong>{employee.joinDate}</strong>).
                    </Typography>

                    <Alert severity="warning">
                        Hệ thống sẽ tự động tạo bản sao lưu nguyên trạng trước khi cập nhật. Nếu thao tác nhầm,
                        hãy dùng chức năng <strong>Lịch sử &amp; Khôi phục</strong> để hoàn tác thay vì nhập
                        ngày gia nhập lại (tránh làm sai mốc tính thâm niên).
                    </Alert>

                    <TextField
                        fullWidth
                        size="small"
                        type="date"
                        label="Ngày nghỉ việc *"
                        slotProps={{ inputLabel: { shrink: true } }}
                        value={leaveDate}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setLeaveDate(e.target.value)}
                    />

                    <TextField
                        fullWidth
                        size="small"
                        multiline
                        minRows={2}
                        label="Lý do nghỉ việc (tùy chọn)"
                        placeholder="Ví dụ: Nghỉ theo nguyện vọng cá nhân..."
                        value={leaveReason}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setLeaveReason(e.target.value)}
                    />
                </Stack>
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={onClose} disabled={submitting}>
                    Hủy bỏ
                </Button>
                <Button
                    variant="contained"
                    color="error"
                    disabled={submitting || !leaveDate}
                    onClick={() => void handleConfirm()}
                >
                    {submitting ? "Đang xử lý..." : "Xác nhận nghỉ việc"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}