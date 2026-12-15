"use client";

import { useMemo, useState } from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    Divider,
    IconButton,
    InputAdornment,
    Paper,
    Stack,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import MonetizationOnRoundedIcon from "@mui/icons-material/MonetizationOnRounded";
import { DEFAULT_PAGE_SIZE, formatVnd } from "@/app/helpers/payroll-rules";
import {
    COMMISSION_REVENUE_SOURCE_OPTIONS,
    COMMISSION_WORK_DAYS_MODE_OPTIONS,
} from "@/app/helpers/commission/constants";
import { CommissionRule, CommissionRuleUpsertPayload } from "@/types/hr";
import { CommissionRuleFormDialog } from "./CommissionRuleFormDialog";
import { PayrollConfirmDialog } from "./PayrollConfirmDialog";

interface CommissionRulesSectionProps {
    rules: CommissionRule[];
    importedPositions: string[];
    unconfiguredPositions: string[];
    submitting: boolean;
    onUpsertRule: (id: string | null, payload: CommissionRuleUpsertPayload) => Promise<void>;
    onDeleteRule: (id: string) => Promise<void>;
}

function getRevenueSourceShortLabel(source: CommissionRule["revenueSource"]): string {
    return (
        COMMISSION_REVENUE_SOURCE_OPTIONS.find((opt) => opt.value === source)?.shortLabel ??
        "Theo chi nhánh"
    );
}

function formatWorkDaysLabel(rule: CommissionRule): string {
    if (rule.workDaysMode === "MIN_THRESHOLD") {
        return `Tối thiểu ${rule.minWorkDays} ngày công`;
    }
    return (
        COMMISSION_WORK_DAYS_MODE_OPTIONS.find((opt) => opt.value === rule.workDaysMode)
            ?.shortLabel ?? "Không xét công"
    );
}

export function CommissionRulesSection({
    rules,
    importedPositions,
    unconfiguredPositions,
    submitting,
    onUpsertRule,
    onDeleteRule,
}: CommissionRulesSectionProps) {
    const [search, setSearch] = useState<string>("");
    const [page, setPage] = useState<number>(0);

    const [formOpen, setFormOpen] = useState<boolean>(false);
    const [editingRule, setEditingRule] = useState<CommissionRule | null>(null);
    const [presetPosition, setPresetPosition] = useState<string | undefined>(undefined);

    const [toggleTarget, setToggleTarget] = useState<CommissionRule | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<CommissionRule | null>(null);

    const configuredPositions = useMemo(() => rules.map((r) => r.position), [rules]);

    const filteredRules = rules.filter((r) =>
        r.position.toLowerCase().includes(search.trim().toLowerCase())
    );

    const safePage = Math.min(
        page,
        Math.max(0, Math.ceil(filteredRules.length / DEFAULT_PAGE_SIZE) - 1)
    );
    const pagedRules = filteredRules.slice(
        safePage * DEFAULT_PAGE_SIZE,
        safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
    );

    const openCreateModal = (preset?: string) => {
        setEditingRule(null);
        setPresetPosition(preset);
        setFormOpen(true);
    };

    const openEditModal = (rule: CommissionRule) => {
        setEditingRule(rule);
        setPresetPosition(undefined);
        setFormOpen(true);
    };

    return (
        <>
            <Paper
                variant="outlined"
                sx={{
                    p: { xs: 2, sm: 2.5 },
                    borderRadius: 3.5,
                    bgcolor: "background.paper",
                }}
            >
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
                        <Box
                            sx={{
                                width: 38,
                                height: 38,
                                borderRadius: 2.5,
                                bgcolor: "primary.main",
                                color: "primary.contrastText",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                            }}
                        >
                            <MonetizationOnRoundedIcon fontSize="small" />
                        </Box>
                        <Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                Khung Hoa Hồng Theo Chức Vụ ({rules.length})
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Tùy chọn nguồn doanh thu (Chi nhánh / Công ty / Cá nhân) và cách chia theo ngày công
                            </Typography>
                        </Box>
                    </Stack>

                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<AddRoundedIcon />}
                        onClick={() => openCreateModal()}
                        sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                        Thêm quy tắc hoa hồng
                    </Button>
                </Stack>

                {unconfiguredPositions.length > 0 && (
                    <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>
                        <Typography variant="caption" sx={{ display: "block", mb: 0.75, fontWeight: 600 }}>
                            Chức vụ nhân sự chưa cấu hình hoa hồng (bấm để khai báo nhanh):
                        </Typography>
                        <Stack direction="row" spacing={0.75} sx={{ flexWrap: "wrap", gap: 0.75 }}>
                            {unconfiguredPositions.slice(0, 12).map((pos) => (
                                <Chip
                                    key={pos}
                                    label={`+ ${pos}`}
                                    size="small"
                                    color="primary"
                                    variant="outlined"
                                    onClick={() => openCreateModal(pos)}
                                />
                            ))}
                        </Stack>
                    </Alert>
                )}

                <TextField
                    size="small"
                    fullWidth
                    placeholder="Tìm theo tên chức vụ..."
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(0);
                    }}
                    sx={{ mb: 2, maxWidth: { sm: 340 } }}
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchRoundedIcon fontSize="small" color="action" />
                                </InputAdornment>
                            ),
                        },
                    }}
                />

                {/* Mobile Cards */}
                <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
                    {pagedRules.length === 0 ? (
                        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                            Chưa có quy tắc hoa hồng nào phù hợp.
                        </Typography>
                    ) : (
                        pagedRules.map((rule) => (
                            <Box
                                key={rule.id}
                                sx={{
                                    p: 1.75,
                                    borderRadius: 2.5,
                                    border: "1px solid",
                                    borderColor: "divider",
                                    bgcolor: rule.isActive ? "background.paper" : "#f8fafc",
                                }}
                            >
                                <Stack
                                    direction="row"
                                    sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}
                                >
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        {rule.position}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        label={rule.isActive ? "Đang áp dụng" : "Tạm ngưng"}
                                        color={rule.isActive ? "success" : "default"}
                                    />
                                </Stack>
                                <Stack spacing={0.5} sx={{ mb: 1.25 }}>
                                    <Typography variant="body2">
                                        Mức trích:{" "}
                                        <strong>
                                            {rule.calculationType === "PERCENT_REVENUE"
                                                ? `${rule.commissionRate}% doanh thu`
                                                : formatVnd(rule.fixedAmount)}
                                        </strong>{" "}
                                        ({getRevenueSourceShortLabel(rule.revenueSource)})
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        Doanh thu tối thiểu: {formatVnd(rule.minRevenueThreshold)}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        Chia &amp; Ngày công: {formatWorkDaysLabel(rule)}
                                    </Typography>
                                </Stack>
                                <Divider sx={{ my: 1 }} />
                                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                                    <Button size="small" onClick={() => setToggleTarget(rule)}>
                                        {rule.isActive ? "Tạm ngưng" : "Kích hoạt"}
                                    </Button>
                                    <Button
                                        size="small"
                                        startIcon={<EditRoundedIcon fontSize="small" />}
                                        onClick={() => openEditModal(rule)}
                                    >
                                        Sửa
                                    </Button>
                                    <Button
                                        size="small"
                                        color="error"
                                        startIcon={<DeleteOutlineRoundedIcon fontSize="small" />}
                                        onClick={() => setDeleteTarget(rule)}
                                    >
                                        Xóa
                                    </Button>
                                </Stack>
                            </Box>
                        ))
                    )}
                </Stack>

                {/* Desktop Table */}
                <TableContainer
                    sx={{
                        display: { xs: "none", md: "block" },
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2.5,
                    }}
                >
                    <Table size="small">
                        <TableHead sx={{ bgcolor: "#f8fafc" }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Chức vụ</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Nguồn doanh thu</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Mức trích quỹ</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>
                                    DT tối thiểu
                                </TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Cách chia &amp; Ngày công</TableCell>
                                <TableCell align="center" sx={{ fontWeight: 700 }}>
                                    Trạng thái
                                </TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>
                                    Thao tác
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {pagedRules.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} align="center" sx={{ py: 3, color: "text.secondary" }}>
                                        Chưa có quy tắc hoa hồng nào phù hợp.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                pagedRules.map((rule) => (
                                    <TableRow key={rule.id} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>
                                            {rule.position}
                                            {rule.note && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                    {rule.note}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                variant="outlined"
                                                label={getRevenueSourceShortLabel(rule.revenueSource)}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                color="primary"
                                                variant="outlined"
                                                label={
                                                    rule.calculationType === "PERCENT_REVENUE"
                                                        ? `${rule.commissionRate}% doanh thu`
                                                        : `${formatVnd(rule.fixedAmount)} cố định`
                                                }
                                            />
                                        </TableCell>
                                        <TableCell align="right">{formatVnd(rule.minRevenueThreshold)}</TableCell>
                                        <TableCell>
                                            <Typography variant="caption">{formatWorkDaysLabel(rule)}</Typography>
                                        </TableCell>
                                        <TableCell align="center">
                                            <Switch
                                                size="small"
                                                checked={rule.isActive}
                                                disabled={submitting}
                                                onChange={() => setToggleTarget(rule)}
                                            />
                                        </TableCell>
                                        <TableCell align="right">
                                            <Tooltip title="Chỉnh sửa">
                                                <IconButton size="small" onClick={() => openEditModal(rule)}>
                                                    <EditRoundedIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Xóa quy tắc">
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                    onClick={() => setDeleteTarget(rule)}
                                                >
                                                    <DeleteOutlineRoundedIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>

                <TablePagination
                    component="div"
                    count={filteredRules.length}
                    page={safePage}
                    onPageChange={(_, newPage) => setPage(newPage)}
                    rowsPerPage={DEFAULT_PAGE_SIZE}
                    rowsPerPageOptions={[DEFAULT_PAGE_SIZE]}
                    labelDisplayedRows={({ from, to, count }) => `${from}–${to} trong ${count} chức vụ`}
                />
            </Paper>

            <CommissionRuleFormDialog
                open={formOpen}
                editingRule={editingRule}
                presetPosition={presetPosition}
                importedPositions={importedPositions}
                configuredPositions={configuredPositions}
                submitting={submitting}
                onClose={() => setFormOpen(false)}
                onSubmit={async (payload, id) => {
                    await onUpsertRule(id ?? null, payload);
                }}
            />

            <PayrollConfirmDialog
                open={Boolean(toggleTarget)}
                title="Xác nhận đổi trạng thái quy tắc"
                description={
                    toggleTarget?.isActive
                        ? `Tạm ngưng áp dụng hoa hồng cho chức vụ "${toggleTarget?.position}"?`
                        : `Kích hoạt lại hoa hồng cho chức vụ "${toggleTarget?.position}"?`
                }
                confirmLabel="Xác nhận"
                submitting={submitting}
                onClose={() => setToggleTarget(null)}
                onConfirm={async () => {
                    if (!toggleTarget) return;
                    await onUpsertRule(toggleTarget.id, {
                        position: toggleTarget.position,
                        revenueSource: toggleTarget.revenueSource,
                        calculationType: toggleTarget.calculationType,
                        commissionRate: toggleTarget.commissionRate,
                        fixedAmount: toggleTarget.fixedAmount,
                        minRevenueThreshold: toggleTarget.minRevenueThreshold,
                        workDaysMode: toggleTarget.workDaysMode,
                        minWorkDays: toggleTarget.minWorkDays,
                        note: toggleTarget.note,
                        isActive: !toggleTarget.isActive,
                    });
                    setToggleTarget(null);
                }}
            />

            <PayrollConfirmDialog
                open={Boolean(deleteTarget)}
                title="Xác nhận xóa quy tắc hoa hồng"
                description={`Bạn có chắc muốn xóa quy tắc hoa hồng của chức vụ "${deleteTarget?.position}"?`}
                warningText="Các kỳ lương đã chốt snapshot trước đó vẫn được bảo toàn, nhưng các kỳ chưa chốt sẽ không còn áp dụng quy tắc này."
                confirmLabel="Xóa quy tắc"
                confirmColor="error"
                submitting={submitting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={async () => {
                    if (!deleteTarget) return;
                    await onDeleteRule(deleteTarget.id);
                    setDeleteTarget(null);
                }}
            />
        </>
    );
}