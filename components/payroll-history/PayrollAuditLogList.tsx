"use client";

import { useState } from "react";
import {
    Box,
    Chip,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    SelectChangeEvent,
    Stack,
    TablePagination,
    Typography,
} from "@mui/material";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import { DEFAULT_PAGE_SIZE } from "@/app/helpers/payroll-rules";
import { PayrollAuditEntityType, PayrollRuleAuditLog } from "@/types/hr";

interface PayrollAuditLogListProps {
    logs: PayrollRuleAuditLog[];
}

const ENTITY_LABELS: Record<PayrollAuditEntityType, string> = {
    COMMISSION_RULE: "Khung Hoa hồng",
    SENIORITY_TIER: "Bậc Thâm niên",
    SENIORITY_POLICY: "Lịch chốt & Quy tắc",
    MONTHLY_SNAPSHOT: "Snapshot tháng",
    EXCEL_IMPORT: "Import Excel",
};

export function PayrollAuditLogList({ logs }: PayrollAuditLogListProps) {
    const [entityFilter, setEntityFilter] = useState<"ALL" | PayrollAuditEntityType>("ALL");
    const [page, setPage] = useState<number>(0);

    const filteredLogs = logs.filter((l) =>
        entityFilter === "ALL" ? true : l.entityType === entityFilter
    );

    const safePage = Math.min(
        page,
        Math.max(0, Math.ceil(filteredLogs.length / DEFAULT_PAGE_SIZE) - 1)
    );
    const pagedLogs = filteredLogs.slice(
        safePage * DEFAULT_PAGE_SIZE,
        safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
    );

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
            <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{
                    mb: 2,
                    justifyContent: "space-between",
                    alignItems: { xs: "stretch", sm: "center" },
                }}
            >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                    <HistoryRoundedIcon color="action" />
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        Nhật Ký Thay Đổi &amp; Chốt Sổ ({filteredLogs.length})
                    </Typography>
                </Stack>

                <FormControl size="small" sx={{ minWidth: 210 }}>
                    <InputLabel id="audit-entity-filter">Lọc theo phân hệ</InputLabel>
                    <Select<"ALL" | PayrollAuditEntityType>
                        labelId="audit-entity-filter"
                        label="Lọc theo phân hệ"
                        value={entityFilter}
                        onChange={(e: SelectChangeEvent<"ALL" | PayrollAuditEntityType>) => {
                            setEntityFilter(e.target.value as "ALL" | PayrollAuditEntityType);
                            setPage(0);
                        }}
                    >
                        <MenuItem value="ALL">Tất cả nhật ký</MenuItem>
                        <MenuItem value="COMMISSION_RULE">Khung Hoa hồng</MenuItem>
                        <MenuItem value="SENIORITY_TIER">Bậc Thâm niên</MenuItem>
                        <MenuItem value="SENIORITY_POLICY">Lịch chốt &amp; Quy tắc</MenuItem>
                        <MenuItem value="MONTHLY_SNAPSHOT">Snapshot tháng</MenuItem>
                        <MenuItem value="EXCEL_IMPORT">Import Excel</MenuItem>
                    </Select>
                </FormControl>
            </Stack>

            <Stack spacing={1.25}>
                {pagedLogs.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                        Chưa có nhật ký thay đổi nào.
                    </Typography>
                ) : (
                    pagedLogs.map((log) => (
                        <Box
                            key={log.id}
                            sx={{
                                p: 1.5,
                                borderRadius: 2.5,
                                bgcolor: "#f8fafc",
                                border: "1px solid",
                                borderColor: "divider",
                            }}
                        >
                            <Stack
                                direction={{ xs: "column", sm: "row" }}
                                spacing={1}
                                sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 0.5 }}
                            >
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                    <Chip
                                        size="small"
                                        label={ENTITY_LABELS[log.entityType] || log.entityType}
                                        color="primary"
                                        variant="outlined"
                                    />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        {log.entityLabel}
                                    </Typography>
                                </Stack>
                                <Typography variant="caption" color="text.secondary">
                                    {new Date(log.createdAt).toLocaleString("vi-VN")}
                                </Typography>
                            </Stack>
                            <Typography variant="body2" color="text.secondary">
                                {log.summary}
                            </Typography>
                        </Box>
                    ))
                )}
            </Stack>

            <TablePagination
                component="div"
                count={filteredLogs.length}
                page={safePage}
                onPageChange={(_, newPage) => setPage(newPage)}
                rowsPerPage={DEFAULT_PAGE_SIZE}
                rowsPerPageOptions={[DEFAULT_PAGE_SIZE]}
                labelDisplayedRows={({ from, to, count }) => `${from}–${to} trong ${count} nhật ký`}
            />
        </Paper>
    );
}