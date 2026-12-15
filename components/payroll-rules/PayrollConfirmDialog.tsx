"use client";

import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Stack,
    Typography,
} from "@mui/material";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";

export interface ConfirmDetailItem {
    label: string;
    value: string;
}

interface PayrollConfirmDialogProps {
    open: boolean;
    title: string;
    description: string;
    details?: ConfirmDetailItem[];
    warningText?: string;
    confirmLabel?: string;
    confirmColor?: "primary" | "error" | "warning" | "success";
    submitting?: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void> | void;
}

export function PayrollConfirmDialog({
    open,
    title,
    description,
    details = [],
    warningText,
    confirmLabel = "Xác nhận",
    confirmColor = "primary",
    submitting = false,
    onClose,
    onConfirm,
}: PayrollConfirmDialogProps) {
    return (
        <Dialog
            open={open}
            onClose={submitting ? undefined : onClose}
            maxWidth="xs"
            fullWidth
            slotProps={{ paper: { sx: { borderRadius: 3 } } }}
        >
            <DialogTitle sx={{ pb: 1, fontWeight: 700, fontSize: "1.05rem" }}>
                {title}
            </DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {description}
                </Typography>

                {details.length > 0 && (
                    <Box
                        sx={{
                            p: 1.5,
                            borderRadius: 2,
                            bgcolor: "#f8fafc",
                            border: "1px solid",
                            borderColor: "divider",
                        }}
                    >
                        <Stack spacing={1} divider={<Divider flexItem />}>
                            {details.map((item, idx) => (
                                <Stack
                                    key={`${item.label}-${idx}`}
                                    direction="row"
                                    spacing={1.5}
                                    sx={{ justifyContent: "space-between", alignItems: "flex-start" }}
                                >
                                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 115 }}>
                                        {item.label}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ fontWeight: 600, textAlign: "right", color: "text.primary" }}
                                    >
                                        {item.value}
                                    </Typography>
                                </Stack>
                            ))}
                        </Stack>
                    </Box>
                )}

                {warningText && (
                    <Alert
                        severity="warning"
                        icon={<WarningAmberRoundedIcon fontSize="small" />}
                        sx={{ mt: 1.5, borderRadius: 2, fontSize: "0.78rem" }}
                    >
                        {warningText}
                    </Alert>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.25, pt: 1 }}>
                <Button onClick={onClose} disabled={submitting} color="inherit" size="small">
                    Hủy bỏ
                </Button>
                <Button
                    onClick={() => void onConfirm()}
                    disabled={submitting}
                    variant="contained"
                    color={confirmColor}
                    size="small"
                >
                    {submitting ? "Đang xử lý..." : confirmLabel}
                </Button>
            </DialogActions>
        </Dialog>
    );
}