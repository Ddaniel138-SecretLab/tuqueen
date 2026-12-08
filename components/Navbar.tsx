"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Container,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";

interface NavbarProps {
  onRefresh?: () => void;
  refreshing?: boolean;
}

export default function Navbar({ onRefresh, refreshing = false }: NavbarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <AppBar
      position="sticky"
      color="inherit"
      sx={{
        borderBottom: "1px solid",
        borderColor: "divider",
        bgcolor: "rgba(255, 255, 255, 0.92)",
        backdropFilter: "blur(8px)",
      }}
    >
      <Container maxWidth="lg">
        <Toolbar
          disableGutters
          sx={{ justifyContent: "space-between", py: 0.5 }}
        >
          <Box
            component={Link}
            href="/"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              textDecoration: "none",
              color: "text.primary",
            }}
          >
            <Avatar
              variant="rounded"
              sx={{ bgcolor: "primary.main", width: 38, height: 38 }}
            >
              <QrCode2RoundedIcon />
            </Avatar>
            <Box>
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 700, lineHeight: 1.2 }}
              >
                Banking Portal
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Tổng hợp & Thanh toán QR
              </Typography>
            </Box>
          </Box>

          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            {onRefresh && (
              <Button
                variant="outlined"
                size="small"
                onClick={onRefresh}
                disabled={refreshing}
                startIcon={<RefreshRoundedIcon />}
              >
                Làm mới
              </Button>
            )}

            <Button
              variant="outlined"
              color="error"
              size="small"
              onClick={handleLogout}
              startIcon={<LogoutRoundedIcon />}
            >
              Đăng xuất
            </Button>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}