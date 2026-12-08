/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Container,
  Grid,
  Pagination,
  Paper,
  Skeleton,
  Typography,
} from "@mui/material";
import Navbar from "@/components/Navbar";
import QrModal from "@/components/QrModal";
import OverviewStats from "@/components/OverviewStats";
import TableSearchBar from "@/components/TableSearchBar";
import TableOverviewCard from "@/components/TableOverviewCard";
import { BankingRequest, TableOverview } from "@/types/banking";

const TABLES_PER_PAGE = 8;

// Strip Vietnamese diacritics for accent-insensitive table search
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export default function HomePage() {
  const [tables, setTables] = useState<TableOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedQr, setSelectedQr] = useState<BankingRequest | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const loadOverview = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/sheets/overview?limit=3", { signal });
      const data = await res.json();
      if (data.status === "success") {
        setTables(data.tables || []);
      } else {
        setErrorMsg("Không thể tải dữ liệu từ Google Sheets. Vui lòng thử lại.");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setErrorMsg("Lỗi kết nối tới máy chủ. Vui lòng kiểm tra mạng.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  const filteredTables = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery);
    if (!normalizedQuery) return tables;
    return tables.filter((table) =>
      normalizeText(table.tableName).includes(normalizedQuery)
    );
  }, [tables, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTables.length / TABLES_PER_PAGE)
  );
  const safePage = Math.min(page, totalPages);

  const paginatedTables = useMemo(() => {
    const startIndex = (safePage - 1) * TABLES_PER_PAGE;
    return filteredTables.slice(startIndex, startIndex + TABLES_PER_PAGE);
  }, [filteredTables, safePage]);

  const { totalRequests, totalChecked, totalUnchecked } = useMemo(
    () =>
      tables.reduce(
        (acc, t) => ({
          totalRequests: acc.totalRequests + t.summary.totalItems,
          totalChecked: acc.totalChecked + t.summary.checkedCount,
          totalUnchecked: acc.totalUnchecked + t.summary.uncheckedCount,
        }),
        { totalRequests: 0, totalChecked: 0, totalUnchecked: 0 }
      ),
    [tables]
  );

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Navbar onRefresh={() => void loadOverview()} refreshing={loading} />

      <Container maxWidth="lg" sx={{ py: 4 }}>
        {!loading && tables.length > 0 && (
          <OverviewStats
            tableCount={tables.length}
            totalRequests={totalRequests}
            totalUnchecked={totalUnchecked}
            totalChecked={totalChecked}
          />
        )}

        <TableSearchBar
          displayedCount={paginatedTables.length}
          totalFilteredCount={filteredTables.length}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
        />

        {errorMsg && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {errorMsg}
          </Alert>
        )}

        {loading && tables.length === 0 ? (
          <Grid container spacing={2.5}>
            {Array.from({ length: TABLES_PER_PAGE }).map((_, idx) => (
              <Grid key={idx} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                  <Skeleton variant="text" width="60%" height={28} />
                  <Skeleton
                    variant="rectangular"
                    height={110}
                    sx={{ mt: 1.5, borderRadius: 2 }}
                  />
                  <Skeleton
                    variant="rectangular"
                    height={34}
                    sx={{ mt: 2, borderRadius: 1.5 }}
                  />
                </Paper>
              </Grid>
            ))}
          </Grid>
        ) : paginatedTables.length === 0 ? (
          <Paper
            variant="outlined"
            sx={{ p: 6, textAlign: "center", borderRadius: 3 }}
          >
            <Typography variant="body2" color="text.secondary">
              {searchQuery
                ? `Không tìm thấy bảng nào khớp với "${searchQuery}".`
                : "Chưa có bảng dữ liệu nào trên Google Sheets."}
            </Typography>
          </Paper>
        ) : (
          <>
            <Grid container spacing={2.5}>
              {paginatedTables.map((table) => (
                <Grid
                  key={table.tableName}
                  size={{ xs: 12, sm: 6, md: 4, lg: 3 }}
                >
                  <TableOverviewCard
                    table={table}
                    onOpenQr={setSelectedQr}
                  />
                </Grid>
              ))}
            </Grid>

            {totalPages > 1 && (
              <Paper
                variant="outlined"
                sx={{
                  mt: 3,
                  px: 2.5,
                  py: 1.75,
                  borderRadius: 3,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 2,
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  Trang <strong>{safePage}</strong> /{" "}
                  <strong>{totalPages}</strong> (Tổng{" "}
                  <strong>{filteredTables.length}</strong> bảng)
                </Typography>

                <Pagination
                  count={totalPages}
                  page={safePage}
                  onChange={(_, value) => setPage(value)}
                  color="primary"
                  shape="rounded"
                  size="small"
                />
              </Paper>
            )}
          </>
        )}
      </Container>

      <QrModal request={selectedQr} onClose={() => setSelectedQr(null)} />
    </Box>
  );
}