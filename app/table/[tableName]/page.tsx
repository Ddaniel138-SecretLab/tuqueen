/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    Alert,
    Box,
    Button,
    Chip,
    Container,
    FormControl,
    Grid,
    InputLabel,
    MenuItem,
    Pagination,
    Paper,
    Select,
    SelectChangeEvent,
    Skeleton,
    Stack,
    Tab,
    Tabs,
    Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import Navbar from "@/components/Navbar";
import QrModal from "@/components/QrModal";
import RequestTable from "@/components/RequestTable";
import { BankingRequest, DetailResponse } from "@/types/banking";

type FilterStatus = "all" | "unchecked" | "checked";

function TableDetailContent({
    params,
}: {
    params: Promise<{ tableName: string }>;
}) {
    const resolvedParams = use(params);
    const tableName = decodeURIComponent(resolvedParams.tableName);

    const [data, setData] = useState<DetailResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState("");
    const [selectedQr, setSelectedQr] = useState<BankingRequest | null>(null);

    const [filterType, setFilterType] = useState<FilterStatus>("all");
    const [filterDate, setFilterDate] = useState<string>("");
    const [page, setPage] = useState<number>(1);
    const limit = 10;

    const fetchDetail = useCallback(async () => {
        setLoading(true);
        setErrorMsg("");
        try {
            const query = new URLSearchParams({
                table: tableName,
                type: filterType,
                date: filterDate,
                page: String(page),
                limit: String(limit),
            });

            const res = await fetch(`/api/sheets/detail?${query.toString()}`);
            const json: DetailResponse = await res.json();
            if (json.status === "success") {
                setData(json);
            } else {
                setErrorMsg("Không thể tải dữ liệu chi tiết của bảng này.");
            }
        } catch {
            setErrorMsg("Lỗi kết nối tới máy chủ. Vui lòng thử lại.");
        } finally {
            setLoading(false);
        }
    }, [tableName, filterType, filterDate, page]);

    useEffect(() => {
        fetchDetail();
    }, [fetchDetail]);

    const handleTabChange = (
        _: React.SyntheticEvent,
        newValue: FilterStatus
    ) => {
        setFilterType(newValue);
        setPage(1);
    };

    const handleDateChange = (event: SelectChangeEvent<string>) => {
        setFilterDate(event.target.value);
        setPage(1);
    };

    const handlePageChange = (_: React.ChangeEvent<unknown>, value: number) => {
        setPage(value);
    };

    return (
        <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
            <Navbar onRefresh={fetchDetail} refreshing={loading} />

            <Container maxWidth="lg" sx={{ py: 4 }}>
                <Box
                    sx={{
                        mb: 3,
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "flex-end",
                        justifyContent: "space-between",
                        gap: 2,
                    }}
                >
                    <Box>
                        <Button
                            component={Link}
                            href="/"
                            size="small"
                            startIcon={<ArrowBackRoundedIcon />}
                            sx={{ mb: 0.5, pl: 0 }}
                        >
                            Quay lại tất cả bảng
                        </Button>
                        <Typography variant="h5" sx={{ fontWeight: 700 }}>
                            {tableName}
                        </Typography>
                    </Box>

                    {data && (
                        <Paper variant="outlined" sx={{ px: 2, py: 1 }}>
                            <Stack
                                direction="row"
                                spacing={1.25}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                }}
                            >
                                <Chip label={`Tổng: ${data.summary.totalAll}`} size="small" />
                                <Chip
                                    label={`Đã check: ${data.summary.checkedCount}`}
                                    size="small"
                                    color="success"
                                    variant="outlined"
                                />
                                <Chip
                                    label={`Chưa check: ${data.summary.uncheckedCount}`}
                                    size="small"
                                    color="warning"
                                    variant="outlined"
                                />
                            </Stack>
                        </Paper>
                    )}
                </Box>

                {errorMsg && (
                    <Alert severity="error" sx={{ mb: 2.5 }}>
                        {errorMsg}
                    </Alert>
                )}

                <Paper
                    variant="outlined"
                    sx={{
                        mb: 2.5,
                        px: 2,
                        py: 1.5,
                        borderRadius: 3,
                    }}
                >
                    <Grid container spacing={2}
                        sx={{
                            alignItems: "center",
                        }}>
                        <Grid size={{ xs: 12, md: 8 }}>
                            <Tabs
                                value={filterType}
                                onChange={handleTabChange}
                                aria-label="Lọc trạng thái đề xuất"
                                sx={{ minHeight: 38 }}
                            >
                                <Tab
                                    label="Tất cả"
                                    value="all"
                                    sx={{ minHeight: 38, py: 0.5 }}
                                />
                                <Tab
                                    label="Chưa check"
                                    value="unchecked"
                                    sx={{ minHeight: 38, py: 0.5 }}
                                />
                                <Tab
                                    label="Đã check"
                                    value="checked"
                                    sx={{ minHeight: 38, py: 0.5 }}
                                />
                            </Tabs>
                        </Grid>

                        <Grid
                            size={{ xs: 12, md: 4 }}
                            sx={{ display: "flex", justifyContent: { md: "flex-end" } }}
                        >
                            <FormControl
                                size="small"
                                sx={{ minWidth: 210, width: { xs: "100%", md: "auto" } }}
                            >
                                <InputLabel id="filter-date-label">Lọc theo ngày</InputLabel>
                                <Select
                                    labelId="filter-date-label"
                                    label="Lọc theo ngày"
                                    value={filterDate}
                                    onChange={handleDateChange}
                                >
                                    <MenuItem value="">Tất cả các ngày</MenuItem>
                                    {data?.summary.availableDates.map((d) => (
                                        <MenuItem key={d} value={d}>
                                            {d}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Paper>

                <Paper variant="outlined" sx={{ overflow: "hidden", borderRadius: 3 }}>
                    {loading ? (
                        <Box sx={{ p: 3 }}>
                            <Skeleton
                                variant="rectangular"
                                height={260}
                                sx={{ borderRadius: 2 }}
                            />
                        </Box>
                    ) : (
                        <RequestTable
                            requests={data?.requests || []}
                            onOpenQr={setSelectedQr}
                            emptyText="Không tìm thấy đề xuất nào khớp với bộ lọc hiện tại."
                        />
                    )}

                    {data && data.pagination.totalItems > 0 && (
                        <Box
                            sx={{
                                px: 2.5,
                                py: 1.75,
                                bgcolor: "#f8fafc",
                                borderTop: "1px solid",
                                borderColor: "divider",
                                display: "flex",
                                flexWrap: "wrap",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 2,
                            }}
                        >
                            <Typography variant="caption" color="text.secondary">
                                Trang <strong>{data.pagination.currentPage}</strong> /{" "}
                                <strong>{data.pagination.totalPages}</strong> (Tổng{" "}
                                <strong>{data.pagination.totalItems}</strong> kết quả)
                            </Typography>

                            <Pagination
                                count={data.pagination.totalPages}
                                page={page}
                                onChange={handlePageChange}
                                color="primary"
                                shape="rounded"
                                size="small"
                                disabled={loading}
                            />
                        </Box>
                    )}
                </Paper>
            </Container>

            <QrModal request={selectedQr} onClose={() => setSelectedQr(null)} />
        </Box>
    );
}

function TableDetailFallback() {
    return (
        <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
            <Navbar refreshing />
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <Skeleton variant="text" width={200} height={36} sx={{ mb: 2 }} />
                <Skeleton
                    variant="rectangular"
                    height={64}
                    sx={{ borderRadius: 3, mb: 2.5 }}
                />
                <Skeleton
                    variant="rectangular"
                    height={320}
                    sx={{ borderRadius: 3 }}
                />
            </Container>
        </Box>
    );
}

export default function TableDetailPage({
    params,
}: {
    params: Promise<{ tableName: string }>;
}) {
    return (
        <Suspense fallback={<TableDetailFallback />}>
            <TableDetailContent params={params} />
        </Suspense>
    );
}