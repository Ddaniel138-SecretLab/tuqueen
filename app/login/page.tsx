"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Container,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import KeyRoundedIcon from "@mui/icons-material/KeyRounded";

export default function LoginPage() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const translateLoginError = (data: {
    code?: string;
    retryAfterMinutes?: number;
    remainingAttempts?: number;
  }) => {
    switch (data.code) {
      case "TOO_MANY_ATTEMPTS":
        return `Nhập sai quá 5 lần. Vui lòng thử lại sau ${data.retryAfterMinutes || 15} phút.`;
      case "TOKEN_REQUIRED":
        return "Vui lòng nhập mã truy cập (Token).";
      case "INVALID_TOKEN":
        return typeof data.remainingAttempts === "number" &&
          data.remainingAttempts > 0
          ? `Token không chính xác hoặc đã hết hạn. Bạn còn ${data.remainingAttempts} lần thử.`
          : "IP của bạn đã bị tạm khóa 15 phút do nhập sai nhiều lần.";
      default:
        return "Xác thực thất bại. Vui lòng kiểm tra lại mã Token.";
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();
      if (!res.ok || data.status !== "success") {
        setError(translateLoginError(data));
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        bgcolor: "background.default",
        py: 4,
      }}
    >
      <Container maxWidth="xs">
        <Paper
          variant="outlined"
          sx={{
            p: 4,
            borderRadius: 3,
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.04)",
          }}
        >
          <Stack spacing={1} sx={{ mb: 3, alignItems: "center" }}>
            <Avatar sx={{ bgcolor: "primary.main", width: 48, height: 48 }}>
              <ShieldOutlinedIcon />
            </Avatar>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Xác thực truy cập
            </Typography>
            <Typography variant="body2" color="text.secondary" align="center">
              Nhập mã Token được gửi qua Gmail để mở phiên làm việc
            </Typography>
          </Stack>

          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2.5}>
              <TextField
                label="Mã truy cập (Access Token)"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Dán chuỗi token 32 ký tự..."
                required
                fullWidth
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <KeyRoundedIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                    sx: {
                      fontFamily: "var(--font-jetbrains-mono), monospace",
                    },
                  },
                }}
              />

              {error && <Alert severity="error">{error}</Alert>}

              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={loading}
              >
                {loading ? "Đang xác thực..." : "Truy cập hệ thống"}
              </Button>
            </Stack>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}