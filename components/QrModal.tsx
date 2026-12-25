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
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { BankingRequest } from "@/types/banking";
import { buildVietQrUrl, normalizeBankCode } from "@/lib/vietqr";

interface QrModalProps {
  request: BankingRequest | null;
  onClose: () => void;
}

export default function QrModal({ request, onClose }: QrModalProps) {
  const [copiedState, setCopiedState] = useState<{ key: string; field: string } | null>(null);
  const [failedQrUrl, setFailedQrUrl] = useState<string | null>(null);

  if (!request) return null;

  const qrUrl = buildVietQrUrl(request);
  const bankCode = normalizeBankCode(request.bank);
  const requestKey = `${request.id}:${qrUrl}`;
  const copiedField = copiedState?.key === requestKey ? copiedState.field : null;
  const imgError = failedQrUrl === qrUrl;

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedState({ key: requestKey, field });
      setTimeout(() => setCopiedState(null), 1500);
    } catch {
      // Clipboard permission denied or unavailable
    }
  };

  return (
    <Dialog
      open={Boolean(request)}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: { borderRadius: 3, p: 0.5 },
        },
      }}
    >
      <DialogTitle component="div" sx={{ pr: 6, pb: 1 }}>
        <Chip
          label={`VietQR • ${bankCode}`}
          color="primary"
          size="small"
          sx={{ fontWeight: 700, mb: 1 }}
        />
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 700, lineHeight: 1.35 }}
        >
          {request.name}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Ngày: {request.date} • Đề xuất: {request.requester}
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
              alt={`VietQR ${request.stk}`}
              onError={() => setFailedQrUrl(qrUrl)}
              sx={{
                width: 240,
                height: 240,
                objectFit: "contain",
                bgcolor: "#ffffff",
                borderRadius: 2,
                p: 1,
              }}
            />
          ) : (
            <Alert severity="warning" sx={{ width: "100%" }}>
              Không tạo được ảnh QR tự động cho ngân hàng{" "}
              <strong>{request.bank}</strong>. Vui lòng sao chép thông tin bên
              dưới để chuyển thủ công.
            </Alert>
          )}
        </Paper>

        <Stack spacing={1.25}>
          <Paper
            variant="outlined"
            sx={{
              px: 1.5,
              py: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
            }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary">
                Số tài khoản ({request.bank})
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  fontWeight: 700,
                  fontFamily: "var(--font-jetbrains-mono), monospace",
                }}
              >
                {request.stk}
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color={copiedField === "stk" ? "success" : "primary"}
              startIcon={
                copiedField === "stk" ? (
                  <CheckRoundedIcon fontSize="small" />
                ) : (
                  <ContentCopyRoundedIcon fontSize="small" />
                )
              }
              onClick={() => handleCopy("stk", request.stk)}
            >
              {copiedField === "stk" ? "Đã sao chép" : "Sao chép"}
            </Button>
          </Paper>

          <Paper
            variant="outlined"
            sx={{
              px: 1.5,
              py: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
            }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary">
                Số tiền thanh toán
              </Typography>
              <Typography
                variant="body2"
                color="primary.main"
                sx={{ fontWeight: 700 }}
              >
                {request.payDisplay}
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color={copiedField === "pay" ? "success" : "primary"}
              startIcon={
                copiedField === "pay" ? (
                  <CheckRoundedIcon fontSize="small" />
                ) : (
                  <ContentCopyRoundedIcon fontSize="small" />
                )
              }
              onClick={() => handleCopy("pay", String(request.pay))}
            >
              {copiedField === "pay" ? "Đã sao chép" : "Sao chép số"}
            </Button>
          </Paper>

          <Paper
            variant="outlined"
            sx={{
              px: 1.5,
              py: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">
                Nội dung chuyển khoản
              </Typography>
              <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                {request.info || "(Trống)"}
              </Typography>
            </Box>
            {request.info && (
              <Button
                size="small"
                variant="outlined"
                sx={{ flexShrink: 0 }}
                color={copiedField === "info" ? "success" : "primary"}
                startIcon={
                  copiedField === "info" ? (
                    <CheckRoundedIcon fontSize="small" />
                  ) : (
                    <ContentCopyRoundedIcon fontSize="small" />
                  )
                }
                onClick={() => handleCopy("info", request.info)}
              >
                {copiedField === "info" ? "Đã sao chép" : "Sao chép"}
              </Button>
            )}
          </Paper>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}