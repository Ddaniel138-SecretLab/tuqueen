"use client";

import { useState } from "react";
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import { BankingRequest } from "@/types/banking";

interface RequestTableProps {
  requests: BankingRequest[];
  onOpenQr: (req: BankingRequest) => void;
  emptyText?: string;
}

export default function RequestTable({
  requests,
  onOpenQr,
  emptyText = "Chưa có đề xuất nào.",
}: RequestTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyStk = async (req: BankingRequest) => {
    try {
      await navigator.clipboard.writeText(req.stk);
      setCopiedId(req.id);
      setTimeout(() => setCopiedId(null), 1200);
    } catch {
      // Clipboard permission denied or unavailable
    }
  };

  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: "#f8fafc" }}>
            <TableCell sx={{ fontWeight: 700, py: 1.5 }}>
              Ngày / Người tạo
            </TableCell>
            <TableCell sx={{ fontWeight: 700, py: 1.5 }}>
              Tài khoản nhận
            </TableCell>
            <TableCell align="right" sx={{ fontWeight: 700, py: 1.5 }}>
              Số tiền
            </TableCell>
            <TableCell sx={{ fontWeight: 700, py: 1.5 }}>Nội dung</TableCell>
            <TableCell align="center" sx={{ fontWeight: 700, py: 1.5 }}>
              Trạng thái
            </TableCell>
            <TableCell align="right" sx={{ fontWeight: 700, py: 1.5 }}>
              Thao tác
            </TableCell>
          </TableRow>
        </TableHead>

        <TableBody>
          {requests.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                <Typography variant="body2" color="text.secondary">
                  {emptyText}
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            requests.map((req) => (
              <TableRow key={req.id} hover>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {req.date}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {req.requester}
                  </Typography>
                </TableCell>

                <TableCell>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                    <Chip
                      label={req.bank.toUpperCase()}
                      size="small"
                      variant="outlined"
                      sx={{ fontWeight: 700, height: 22, fontSize: "0.7rem" }}
                    />
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 700,
                        fontFamily: "var(--font-jetbrains-mono), monospace",
                      }}
                    >
                      {req.stk}
                    </Typography>
                    <Tooltip title="Sao chép STK">
                      <IconButton
                        size="small"
                        onClick={() => handleCopyStk(req)}
                        color={copiedId === req.id ? "success" : "default"}
                      >
                        {copiedId === req.id ? (
                          <CheckRoundedIcon sx={{ fontSize: 16 }} />
                        ) : (
                          <ContentCopyRoundedIcon sx={{ fontSize: 16 }} />
                        )}
                      </IconButton>
                    </Tooltip>
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    noWrap
                    sx={{ display: "block", maxWidth: 280 }}
                  >
                    {req.name}
                  </Typography>
                </TableCell>

                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {req.payDisplay}
                  </Typography>
                </TableCell>

                <TableCell>
                  <Box sx={{ maxWidth: 230 }}>
                    <Typography variant="body2" noWrap>
                      {req.info}
                    </Typography>
                    {req.description && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        noWrap
                        sx={{ display: "block" }}
                      >
                        {req.description}
                      </Typography>
                    )}
                  </Box>
                </TableCell>

                <TableCell align="center" sx={{ whiteSpace: "nowrap" }}>
                  {req.checked ? (
                    <Chip
                      icon={<CheckCircleOutlineRoundedIcon />}
                      label="Đã check"
                      color="success"
                      size="small"
                      variant="outlined"
                    />
                  ) : (
                    <Chip
                      icon={<AccessTimeRoundedIcon />}
                      label="Chưa check"
                      color="warning"
                      size="small"
                      variant="outlined"
                    />
                  )}
                </TableCell>

                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<QrCode2RoundedIcon />}
                    onClick={() => onOpenQr(req)}
                  >
                    Tạo QR
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}