"use client";

import { Avatar, Box, Grid, Paper, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import PendingActionsRoundedIcon from "@mui/icons-material/PendingActionsRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";

interface OverviewStatsProps {
    tableCount: number;
    totalRequests: number;
    totalUnchecked: number;
    totalChecked: number;
}

export default function OverviewStats({
    tableCount,
    totalRequests,
    totalUnchecked,
    totalChecked,
}: OverviewStatsProps) {
    const theme = useTheme();

    const stats = [
        {
            label: `Tổng đề xuất (${tableCount} bảng)`,
            value: totalRequests,
            color: theme.palette.primary.main,
            icon: <ReceiptLongRoundedIcon />,
        },
        {
            label: "Chưa thanh toán / Chưa check",
            value: totalUnchecked,
            color: theme.palette.warning.main,
            icon: <PendingActionsRoundedIcon />,
        },
        {
            label: "Đã hoàn tất / Đã check",
            value: totalChecked,
            color: theme.palette.success.main,
            icon: <CheckCircleRoundedIcon />,
        },
    ];

    return (
        <Grid container spacing={2.5} sx={{ mb: 3 }}>
            {stats.map((stat) => (
                <Grid key={stat.label} size={{ xs: 12, sm: 4 }}>
                    <Paper
                        variant="outlined"
                        sx={{
                            p: 2.5,
                            borderRadius: 3,
                            position: "relative",
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 2,
                            background: `linear-gradient(135deg, #ffffff 60%, ${alpha(stat.color, 0.06)} 100%)`,
                            borderColor: alpha(stat.color, 0.24),
                            transition: "transform 0.2s, box-shadow 0.2s",
                            "&:hover": {
                                transform: "translateY(-2px)",
                                boxShadow: `0 8px 20px ${alpha(stat.color, 0.12)}`,
                            },
                            "&::before": {
                                content: '""',
                                position: "absolute",
                                left: 0,
                                top: 0,
                                bottom: 0,
                                width: 4,
                                bgcolor: stat.color,
                            },
                        }}
                    >
                        <Box sx={{ minWidth: 0 }}>
                            <Typography
                                variant="caption"
                                color="text.secondary"
                                noWrap
                                sx={{ display: "block", fontWeight: 600 }}
                            >
                                {stat.label}
                            </Typography>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontWeight: 700,
                                    mt: 0.5,
                                    color: stat.color,
                                    fontVariantNumeric: "tabular-nums",
                                }}
                            >
                                {stat.value.toLocaleString("vi-VN")}
                            </Typography>
                        </Box>

                        <Avatar
                            variant="rounded"
                            sx={{
                                width: 46,
                                height: 46,
                                borderRadius: 2.5,
                                bgcolor: alpha(stat.color, 0.12),
                                color: stat.color,
                                flexShrink: 0,
                            }}
                        >
                            {stat.icon}
                        </Avatar>
                    </Paper>
                </Grid>
            ))}
        </Grid>
    );
}
