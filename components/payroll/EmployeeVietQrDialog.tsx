"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { buildEmployeeVietQrUrl, normalizeBankCode, sanitizeTransferNote } from "@/lib/vietqr";
import { formatVnd } from "@/app/helpers/payroll-rules";

export interface EmployeeQrPayload {
  employeeCode: string;
  employeeName: string;
  bankName: string;
  bankAccountNumber: string;
  amount: number;
  month: string;
  notePrefix?: string;
}

interface EmployeeVietQrDialogProps {
  target: EmployeeQrPayload | null;
  onClose: () => void;
}

export function EmployeeVietQrDialog({ target, onClose }: EmployeeVietQrDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [copiedState, setCopiedState] = useState<{ key: string; field: string } | null>(null);
  const [failedQrUrl, setFailedQrUrl] = useState<string | null>(null);

  if (!target) return null;

  const prefix = target.notePrefix || "LUONG";
  const transferNote = sanitizeTransferNote(
    `${prefix} ${target.month.replace("-", "")} ${target.employeeCode}`
  );
  const qrUrl = buildEmployeeVietQrUrl({
    bankName: target.bankName,
    accountNumber: target.bankAccountNumber,
    accountHolder: target.employeeName,
    amount: target.amount,
    note: transferNote,
  });
  const bankCode = normalizeBankCode(target.bankName || "");
  const targetKey = `${target.employeeCode}:${target.month}:${target.amount}:${prefix}`;
  const copiedField = copiedState?.key === targetKey ? copiedState.field : null;
  const imgError = Boolean(qrUrl && failedQrUrl === qrUrl);

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedState({ key: targetKey, field });
      setTimeout(() => setCopiedState(null), 1500);
    } catch {
      // Clipboard permission denied or unavailable
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      fullScreen={isMobile}
      slotProps={{
        paper: { sx: { borderRadius: isMobile ? 0 : 3, p: 0.5 } },
      }}
    >
      <DialogTitle component="div" sx={{ pr: 6, pb: 1 }}>
        <Chip
          label={bankCode ? `VietQR • ${bankCode}` : "VietQR"}
          color="primary"
          size="small"
          sx={{ fontWeight: 700, mb: 1 }}
        />
        <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.35 }}>
          {target.employeeName} ({target.employeeCode})
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Kỳ lương {target.month}
        </Typography>

        <IconButton
          aria-label="Đóng hộp thoại"
          onClick={onClose}
          size="small"
          sx={{ position: "absolute", right: 14, top: 14 }}
        >
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        {!qrUrl ? (
          <Alert severity="warning" sx={{ borderRadius: 2, mb: 2 }}>
            Chưa thể tạo mã QR do nhân viên thiếu số tài khoản hoặc số tiền chi trả bằng 0.
          </Alert>
        ) : (
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              mb: 2,
              bgcolor: "#f8fafc",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            {!imgError ? (
              <Box
                component="img"
                src={qrUrl}
                alt={`VietQR ${target.bankAccountNumber}`}
                onError={() => setFailedQrUrl(qrUrl)}
                sx={{ width: "100%", maxWidth: 260, height: "auto", borderRadius: 2 }}
              />
            ) : (
              <Alert severity="error">Không tải được ảnh VietQR. Kiểm tra lại mã ngân hàng.</Alert>
            )}
          </Paper>
        )}

        <Stack spacing={1.25}>
          {[
            { key: "bank", label: "Ngân hàng", value: target.bankName || "Chưa cập nhật" },
            {
              key: "stk",
              label: "Số tài khoản",
              value: target.bankAccountNumber || "Chưa cập nhật",
              copyable: Boolean(target.bankAccountNumber),
            },
            {
              key: "amount",
              label: "Số tiền",
              value: formatVnd(target.amount),
              copyable: target.amount > 0,
              rawCopy: String(Math.round(target.amount)),
            },
            {
              key: "note",
              label: "Nội dung CK",
              value: transferNote,
              copyable: true,
            },
          ].map((item) => (
            <Stack
              key={item.key}
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                p: 1.25,
                borderRadius: 2,
                bgcolor: "#f8fafc",
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                  {item.label}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {item.value}
                </Typography>
              </Box>
              {item.copyable && (
                <Button
                  size="small"
                  variant="text"
                  startIcon={
                    copiedField === item.key ? (
                      <CheckRoundedIcon fontSize="small" />
                    ) : (
                      <ContentCopyRoundedIcon fontSize="small" />
                    )
                  }
                  onClick={() => handleCopy(item.key, item.rawCopy ?? item.value)}
                >
                  {copiedField === item.key ? "Đã chép" : "Chép"}
                </Button>
              )}
            </Stack>
          ))}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
