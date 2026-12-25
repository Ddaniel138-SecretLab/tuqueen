"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";

interface NavbarProps {
  onRefresh?: () => void;
  refreshing?: boolean;
}

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  matchPrefixes?: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Thanh toán Sheets",
    href: "/",
    icon: <ReceiptLongRoundedIcon fontSize="small" />,
    matchPrefixes: ["/table"],
  },
  {
    label: "Nhân viên",
    href: "/employees",
    icon: <PeopleAltRoundedIcon fontSize="small" />,
  },
  {
    label: "Khung hoa hồng & Thâm niên",
    href: "/payroll-rules",
    icon: <TuneRoundedIcon fontSize="small" />,
  },
  {
    label: "Tính Hoa hồng & Thâm niên",
    href: "/payroll",
    icon: <QrCode2RoundedIcon fontSize="small" />,
  },
  {
    label: "Lương Excel & QR",
    href: "/salary-qr",
    icon: <ReceiptLongRoundedIcon fontSize="small" />,
  },
];

export default function Navbar({ onRefresh, refreshing = false }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const theme = useTheme();
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  // Hide global navbar on login page
  if (pathname === "/login") {
    return null;
  }

  const isActiveItem = (item: NavItem): boolean => {
    if (item.href === "/") {
      return (
        pathname === "/" ||
        Boolean(item.matchPrefixes?.some((prefix) => pathname.startsWith(prefix)))
      );
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error("[Navbar] Logout request failed:", err);
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  return (
    <>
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
        <Container maxWidth="xl">
          <Toolbar
            disableGutters
            sx={{
              minHeight: { xs: 62, sm: 68 },
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <IconButton
                edge="start"
                color="inherit"
                aria-label="Mở menu điều hướng"
                onClick={() => setMobileOpen(true)}
                sx={{ display: { lg: "none" } }}
              >
                <MenuRoundedIcon />
              </IconButton>

              <Box
                component={Link}
                href="/"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  textDecoration: "none",
                  color: "inherit",
                  flexShrink: 0,
                  "&:hover .brand-icon": {
                    transform: "translateY(-1px)",
                    boxShadow: `0 6px 16px ${alpha(theme.palette.primary.main, 0.32)}`,
                  },
                }}
              >
                <Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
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
                    sx={{ display: { xs: "none", sm: "block" }, mt: 0.2 }}
                  >
                    Không gian tổng hợp & tối ưu vận hành
                  </Typography>
                </Box>
              </Box>
            </Stack>

            <Stack
              direction="row"
              spacing={0.75}
              sx={{
                display: { xs: "none", lg: "flex" },
                alignItems: "center",
              }}
            >
              {NAV_ITEMS.map((item: NavItem) => {
                const active = isActiveItem(item);
                return (
                  <Button
                    key={item.href}
                    component={Link}
                    href={item.href}
                    size="small"
                    startIcon={item.icon}
                    sx={{
                      borderRadius: 2,
                      px: 1.5,
                      py: 0.75,
                      whiteSpace: "nowrap",
                      textTransform: "none",
                      fontWeight: active ? 700 : 500,
                      color: active ? "primary.main" : "text.secondary",
                      bgcolor: active ? alpha(theme.palette.primary.main, 0.1) : "transparent",
                      "&:hover": {
                        bgcolor: active
                          ? alpha(theme.palette.primary.main, 0.14)
                          : alpha(theme.palette.text.primary, 0.05),
                        color: active ? "primary.main" : "text.primary",
                      },
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Stack>

            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", flexShrink: 0 }}>
              {onRefresh && (
                <Button
                  variant="outlined"
                  size="small"
                  onClick={onRefresh}
                  disabled={refreshing}
                  startIcon={
                    <RefreshRoundedIcon
                      sx={{
                        animation: refreshing ? "spin 0.9s linear infinite" : "none",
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
                onClick={() => void handleLogout()}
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

      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{ display: { lg: "none" } }}
      >
        <Box sx={{ width: 280, pt: 2 }}>
          <Box sx={{ px: 2.5, pb: 1.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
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
                }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
              Không gian tổng hợp & tối ưu vận hành
            </Typography>
          </Box>
          <Divider />
          <List sx={{ px: 1.25, py: 1 }}>
            {NAV_ITEMS.map((item: NavItem) => {
              const active = isActiveItem(item);
              return (
                <ListItemButton
                  key={item.href}
                  component={Link}
                  href={item.href}
                  selected={active}
                  onClick={() => setMobileOpen(false)}
                  sx={{
                    borderRadius: 2,
                    mb: 0.5,
                    "&.Mui-selected": {
                      bgcolor: alpha(theme.palette.primary.main, 0.1),
                      color: "primary.main",
                      "&:hover": {
                        bgcolor: alpha(theme.palette.primary.main, 0.14),
                      },
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 36,
                      color: active ? "primary.main" : "text.secondary",
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    slotProps={{
                      primary: {
                        variant: "body2",
                        // fontWeight: active ? 700 : 500,
                      },
                    }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </Box>
      </Drawer>
    </>
  );
}