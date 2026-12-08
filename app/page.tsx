/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Grid,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import TableChartRoundedIcon from "@mui/icons-material/TableChartRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import Navbar from "@/components/Navbar";
import QrModal from "@/components/QrModal";
import RequestTable from "@/components/RequestTable";
import { BankingRequest, TableOverview } from "@/types/banking";

export default function HomePage() {
  const [tables, setTables] = useState<TableOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedQr, setSelectedQr] = useState<BankingRequest | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/sheets/overview?limit=5");
      const data = await res.json();
      if (data.status === "success") {
        setTables(data.tables || []);
      } else {
        setErrorMsg("Không thể tải dữ liệu từ Google Sheets. Vui lòng thử lại.");
      }
    } catch {
      setErrorMsg("Lỗi kết nối tới máy chủ. Vui lòng kiểm tra mạng.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const totalRequests = tables.reduce(
    (acc, t) => acc + t.summary.totalItems,
    0
  );
  const totalChecked = tables.reduce(
    (acc, t) => acc + t.summary.checkedCount,
    0
  );
  const totalUnchecked = tables.reduce(
    (acc, t) => acc + t.summary.uncheckedCount,
    0
  );

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Navbar onRefresh={fetchOverview} refreshing={loading} />

      <Container maxWidth="lg" sx={{ py: 4 }}>
        {/* Thẻ thống kê tổng quan dùng MUI Grid v9 (size={{ ... }}) */}
        {!loading && tables.length > 0 && (
          <Grid container spacing={2} sx={{ mb: 3.5 }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                <Typography variant="caption" color="text.secondary">
                  Tổng đề xuất ({tables.length} bảng)
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5 }}>
                  {totalRequests}
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                <Typography variant="caption" color="text.secondary">
                  Chưa thanh toán / Chưa check
                </Typography>
                <Typography
                  variant="h5"
                  color="warning.main"
                  sx={{ fontWeight: 700, mt: 0.5 }}
                >
                  {totalUnchecked}
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                <Typography variant="caption" color="text.secondary">
                  Đã hoàn tất / Đã check
                </Typography>
                <Typography
                  variant="h5"
                  color="success.main"
                  sx={{ fontWeight: 700, mt: 0.5 }}
                >
                  {totalChecked}
                </Typography>
              </Paper>
            </Grid>
          </Grid>
        )}

        {errorMsg && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {errorMsg}
          </Alert>
        )}

        {loading && tables.length === 0 ? (
          <Stack spacing={3}>
            {[1, 2].map((item) => (
              <Paper key={item} variant="outlined" sx={{ p: 3 }}>
                <Skeleton variant="text" width={220} height={32} />
                <Skeleton
                  variant="rectangular"
                  height={180}
                  sx={{ mt: 2, borderRadius: 2 }}
                />
              </Paper>
            ))}
          </Stack>
        ) : (
          <Stack spacing={3.5}>
            {tables.map((table) => (
              <Paper
                key={table.tableName}
                variant="outlined"
                sx={{ overflow: "hidden", borderRadius: 3 }}
              >
                <Box
                  sx={{
                    px: 2.5,
                    py: 2,
                    bgcolor: "#f8fafc",
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <Avatar
                      variant="rounded"
                      sx={{
                        bgcolor: (theme) =>
                          alpha(theme.palette.primary.main, 0.12),
                        color: "primary.main",
                        width: 40,
                        height: 40,
                      }}
                    >
                      <TableChartRoundedIcon />
                    </Avatar>
                    <Box>
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 700, lineHeight: 1.2 }}
                      >
                        {table.tableName}
                      </Typography>
                      <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{ mt: 0.75, flexWrap: "wrap" }}
                      >
                        <Chip
                          label={`Tổng: ${table.summary.totalItems}`}
                          size="small"
                          variant="outlined"
                        />
                        <Chip
                          label={`Đã check: ${table.summary.checkedCount}`}
                          size="small"
                          color="success"
                          variant="outlined"
                        />
                        <Chip
                          label={`Chưa check: ${table.summary.uncheckedCount}`}
                          size="small"
                          color="warning"
                          variant="outlined"
                        />
                      </Stack>
                    </Box>
                  </Stack>

                  <Button
                    component={Link}
                    href={`/table/${encodeURIComponent(table.tableName)}`}
                    variant="outlined"
                    size="small"
                    endIcon={<ArrowForwardRoundedIcon />}
                  >
                    Xem chi tiết & Lọc
                  </Button>
                </Box>

                <RequestTable
                  requests={table.requests}
                  onOpenQr={setSelectedQr}
                  emptyText="Chưa có đề xuất nào trong bảng này."
                />
              </Paper>
            ))}
          </Stack>
        )}
      </Container>

      <QrModal request={selectedQr} onClose={() => setSelectedQr(null)} />
    </Box>
  );
}