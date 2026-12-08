"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import SpaceDashboardRoundedIcon from "@mui/icons-material/SpaceDashboardRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";

interface NavbarProps {
  onRefresh?: () => void;
  refreshing?: boolean;
}

export default function Navbar({ onRefresh, refreshing = false }: NavbarProps) {
  const router = useRouter();
  const theme = useTheme();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        borderBottom: "1px solid",
        borderColor: "divider",
        bgcolor: "rgba(255, 255, 255, 0.86)",
        backdropFilter: "blur(12px)",
        color: "text.primary",
      }}
    >
      <Container maxWidth="lg">
        <Toolbar
          disableGutters
          sx={{
            minHeight: { xs: 62, sm: 68 },
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Box
            component={Link}
            href="/"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              textDecoration: "none",
              color: "inherit",
              "&:hover .brand-icon": {
                transform: "translateY(-1px)",
                boxShadow: `0 6px 16px ${alpha(theme.palette.primary.main, 0.32)}`,
              },
            }}
          >

            <Box>
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: "center" }}
              >
                <Typography
                  variant="subtitle1"
                  sx={{
                    fontWeight: 700,
                    lineHeight: 1.2,
                    letterSpacing: "-0.01em",
                  }}
                >
                  Personal Hub
                </Typography>
                <Chip
                  label="Workspace"
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.primary.main, 0.1),
                    color: "primary.main",
                    display: { xs: "none", sm: "inline-flex" },
                  }}
                />
              </Stack>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", mt: 0.2 }}
              >
                Không gian tổng hợp & tối ưu vận hành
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
                startIcon={
                  <RefreshRoundedIcon
                    sx={{
                      animation: refreshing
                        ? "spin 0.9s linear infinite"
                        : "none",
                      "@keyframes spin": {
                        "0%": { transform: "rotate(0deg)" },
                        "100%": { transform: "rotate(360deg)" },
                      },
                    }}
                  />
                }
                sx={{
                  borderRadius: 2,
                  px: 1.5,
                  borderColor: "divider",
                  color: "text.primary",
                  bgcolor: "background.paper",
                  "&:hover": {
                    borderColor: "primary.main",
                    bgcolor: alpha(theme.palette.primary.main, 0.04),
                  },
                }}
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
              sx={{
                borderRadius: 2,
                px: 1.5,
                borderColor: alpha(theme.palette.error.main, 0.3),
                bgcolor: alpha(theme.palette.error.main, 0.04),
                "&:hover": {
                  borderColor: "error.main",
                  bgcolor: alpha(theme.palette.error.main, 0.1),
                },
              }}
            >
              Đăng xuất
            </Button>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}