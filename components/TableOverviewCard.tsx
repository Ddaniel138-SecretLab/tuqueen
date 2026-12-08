"use client";

import Link from "next/link";
import {
    Avatar,
    Box,
    Button,
    Chip,
    Divider,
    IconButton,
    Paper,
    Stack,
    Tooltip,
    Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import TableChartRoundedIcon from "@mui/icons-material/TableChartRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import { BankingRequest, TableOverview } from "@/types/banking";

interface TableOverviewCardProps {
    table: TableOverview;
    onOpenQr: (req: BankingRequest) => void;
}

export default function TableOverviewCard({
    table,
    onOpenQr,
}: TableOverviewCardProps) {
    return (
        <Paper
            variant="outlined"
            sx={{
                height: "100%",
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                transition: "border-color 0.2s, box-shadow 0.2s",
                "&:hover": {
                    borderColor: "primary.main",
                    boxShadow: "0 6px 20px rgba(21, 101, 192, 0.08)",
                },
            }}
        >
            <Box sx={{ p: 2 }}>
                <Stack
                    direction="row"
                    spacing={1.25}
                    sx={{ alignItems: "center", mb: 1.5 }}
                >
                    <Avatar
                        variant="rounded"
                        sx={{
                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                            color: "primary.main",
                            width: 36,
                            height: 36,
                            flexShrink: 0,
                        }}
                    >
                        <TableChartRoundedIcon fontSize="small" />
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Tooltip title={table.tableName}>
                            <Typography
                                variant="subtitle1"
                                noWrap
                                sx={{ fontWeight: 700, lineHeight: 1.25 }}
                            >
                                {table.tableName}
                            </Typography>
                        </Tooltip>
                        <Typography variant="caption" color="text.secondary">
                            Tổng {table.summary.totalItems} đề xuất
                        </Typography>
                    </Box>
                </Stack>

                <Stack
                    direction="row"
                    spacing={0.75}
                    useFlexGap
                    sx={{ flexWrap: "wrap", mb: 1.75 }}
                >
                    <Chip
                        label={`Chưa check: ${table.summary.uncheckedCount}`}
                        size="small"
                        color="warning"
                        variant="outlined"
                        sx={{ fontSize: "0.72rem", height: 24 }}
                    />
                    <Chip
                        label={`Đã check: ${table.summary.checkedCount}`}
                        size="small"
                        color="success"
                        variant="outlined"
                        sx={{ fontSize: "0.72rem", height: 24 }}
                    />
                </Stack>

                <Divider sx={{ mb: 1.5 }} />

                {table.requests.length === 0 ? (
                    <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: "block", py: 1 }}
                    >
                        Chưa có đề xuất nào.
                    </Typography>
                ) : (
                    <Stack spacing={1}>
                        {table.requests.slice(0, 2).map((req) => (
                            <Box
                                key={req.id}
                                sx={{
                                    px: 1.25,
                                    py: 0.75,
                                    borderRadius: 1.5,
                                    bgcolor: "#f8fafc",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 1,
                                }}
                            >
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography
                                        variant="caption"
                                        noWrap
                                        sx={{ display: "block", fontWeight: 600 }}
                                    >
                                        {req.payDisplay}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        noWrap
                                        sx={{ display: "block", fontSize: "0.7rem" }}
                                    >
                                        {req.bank.toUpperCase()} • {req.requester}
                                    </Typography>
                                </Box>

                                <Tooltip title="Tạo mã QR nhanh">
                                    <IconButton
                                        size="small"
                                        color="primary"
                                        aria-label="Tạo mã QR"
                                        onClick={() => onOpenQr(req)}
                                    >
                                        <QrCode2RoundedIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Box>

            <Box sx={{ px: 2, pb: 2, pt: 0.5 }}>
                <Button
                    component={Link}
                    href={`/table/${encodeURIComponent(table.tableName)}`}
                    variant="outlined"
                    size="small"
                    fullWidth
                    endIcon={<ArrowForwardRoundedIcon />}
                >
                    Xem chi tiết & Lọc
                </Button>
            </Box>
        </Paper>
    );
}