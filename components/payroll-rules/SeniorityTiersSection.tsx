"use client";

import { useState } from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Grid,
    IconButton,
    Paper,
    Stack,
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
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import {
    DEFAULT_PAGE_SIZE,
    findOverlappingSeniorityTier,
    validateSeniorityTierPayload,
} from "@/app/helpers/payroll-rules";
import { SeniorityTier, SeniorityTierUpsertPayload } from "@/types/hr";
import { PayrollConfirmDialog } from "./PayrollConfirmDialog";

interface SeniorityTiersSectionProps {
    tiers: SeniorityTier[];
    submitting: boolean;
    onUpsertTier: (id: string | null, payload: SeniorityTierUpsertPayload) => Promise<void>;
    onDeleteTier: (id: string) => Promise<void>;
}

const EMPTY_TIER: SeniorityTierUpsertPayload = {
    name: "",
    minMonths: 6,
    maxMonths: 12,
    bonusPercentBaseSalary: 3,
    note: "",
};

function formatRangeLabel(tier: Pick<SeniorityTier, "minMonths" | "maxMonths">): string {
    if (tier.maxMonths === null) {
        return `Từ ${tier.minMonths} tháng trở lên`;
    }
    return `Từ ${tier.minMonths} đến dưới ${tier.maxMonths} tháng`;
}

export function SeniorityTiersSection({
    tiers,
    submitting,
    onUpsertTier,
    onDeleteTier,
}: SeniorityTiersSectionProps) {
    const [page, setPage] = useState<number>(0);
    const [formOpen, setFormOpen] = useState<boolean>(false);
    const [editingTier, setEditingTier] = useState<SeniorityTier | null>(null);
    const [form, setForm] = useState<SeniorityTierUpsertPayload>(EMPTY_TIER);
    const [formError, setFormError] = useState<string | null>(null);

    const [saveConfirmOpen, setSaveConfirmOpen] = useState<boolean>(false);
    const [deleteTarget, setDeleteTarget] = useState<SeniorityTier | null>(null);

    const safePage = Math.min(page, Math.max(0, Math.ceil(tiers.length / DEFAULT_PAGE_SIZE) - 1));
    const pagedTiers = tiers.slice(
        safePage * DEFAULT_PAGE_SIZE,
        safePage * DEFAULT_PAGE_SIZE + DEFAULT_PAGE_SIZE
    );

    const openCreateModal = () => {
        setEditingTier(null);
        setForm(EMPTY_TIER);
        setFormError(null);
        setFormOpen(true);
    };

    const openEditModal = (tier: SeniorityTier) => {
        setEditingTier(tier);
        setForm({
            name: tier.name,
            minMonths: tier.minMonths,
            maxMonths: tier.maxMonths,
            bonusPercentBaseSalary: tier.bonusPercentBaseSalary,
            note: tier.note ?? "",
        });
        setFormError(null);
        setFormOpen(true);
    };

    const handleRequestSave = () => {
        const err = validateSeniorityTierPayload(form);
        if (err) {
            setFormError(err);
            return;
        }
        const overlap = findOverlappingSeniorityTier(form, tiers, editingTier?.id);
        if (overlap) {
            setFormError(`Khoảng tháng bị chồng chéo với bậc "${overlap.name}".`);
            return;
        }
        setFormError(null);
        setSaveConfirmOpen(true);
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
                                bgcolor: "success.main",
                                color: "success.contrastText",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                            }}
                        >
                            <WorkspacePremiumRoundedIcon fontSize="small" />
                        </Box>
                        <Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                Khung Bậc Thưởng Thâm Niên ({tiers.length})
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Tính theo % lương cơ bản dựa trên số tháng thâm niên tại mốc Cut-off
                            </Typography>
                        </Box>
                    </Stack>

                    <Button
                        variant="contained"
                        color="success"
                        size="small"
                        startIcon={<AddRoundedIcon />}
                        onClick={openCreateModal}
                        sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                        Thêm bậc thâm niên
                    </Button>
                </Stack>

                {/* Mobile Cards */}
                <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
                    {pagedTiers.length === 0 ? (
                        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                            Chưa có bậc thưởng thâm niên nào.
                        </Typography>
                    ) : (
                        pagedTiers.map((tier) => (
                            <Box
                                key={tier.id}
                                sx={{
                                    p: 1.75,
                                    borderRadius: 2.5,
                                    border: "1px solid",
                                    borderColor: "divider",
                                }}
                            >
                                <Stack
                                    direction="row"
                                    sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.75 }}
                                >
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        {tier.name}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color="success"
                                        label={`+${tier.bonusPercentBaseSalary}% lương CB`}
                                    />
                                </Stack>
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                    Điều kiện: {formatRangeLabel(tier)}
                                </Typography>
                                {tier.note && (
                                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                        Ghi chú: {tier.note}
                                    </Typography>
                                )}
                                <Divider sx={{ my: 1 }} />
                                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                                    <Button
                                        size="small"
                                        startIcon={<EditRoundedIcon fontSize="small" />}
                                        onClick={() => openEditModal(tier)}
                                    >
                                        Sửa
                                    </Button>
                                    <Button
                                        size="small"
                                        color="error"
                                        startIcon={<DeleteOutlineRoundedIcon fontSize="small" />}
                                        onClick={() => setDeleteTarget(tier)}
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
                                <TableCell sx={{ fontWeight: 700 }}>Tên bậc thâm niên</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Điều kiện số tháng</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>
                                    Tỷ lệ thưởng (% Lương CB)
                                </TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Ghi chú</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>
                                    Thao tác
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {pagedTiers.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} align="center" sx={{ py: 3, color: "text.secondary" }}>
                                        Chưa có bậc thưởng thâm niên nào.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                pagedTiers.map((tier) => (
                                    <TableRow key={tier.id} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>{tier.name}</TableCell>
                                        <TableCell>{formatRangeLabel(tier)}</TableCell>
                                        <TableCell align="right">
                                            <Chip
                                                size="small"
                                                color="success"
                                                variant="outlined"
                                                label={`+${tier.bonusPercentBaseSalary}%`}
                                            />
                                        </TableCell>
                                        <TableCell>{tier.note || "—"}</TableCell>
                                        <TableCell align="right">
                                            <Tooltip title="Chỉnh sửa">
                                                <IconButton size="small" onClick={() => openEditModal(tier)}>
                                                    <EditRoundedIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Xóa bậc">
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                    onClick={() => setDeleteTarget(tier)}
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
                    count={tiers.length}
                    page={safePage}
                    onPageChange={(_, newPage) => setPage(newPage)}
                    rowsPerPage={DEFAULT_PAGE_SIZE}
                    rowsPerPageOptions={[DEFAULT_PAGE_SIZE]}
                    labelDisplayedRows={({ from, to, count }) => `${from}–${to} trong ${count} bậc`}
                />
            </Paper>

            {/* Form Modal Thêm/Sửa */}
            <Dialog
                open={formOpen}
                onClose={submitting ? undefined : () => setFormOpen(false)}
                maxWidth="xs"
                fullWidth
                slotProps={{ paper: { sx: { borderRadius: 3 } } }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    {editingTier ? `Sửa bậc: ${editingTier.name}` : "Thêm bậc thưởng thâm niên"}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 1 }}>
                        {formError && <Alert severity="error">{formError}</Alert>}

                        <TextField
                            fullWidth
                            size="small"
                            label="Tên bậc thâm niên *"
                            placeholder="VD: Bậc 1 (6 - 12 tháng)"
                            value={form.name}
                            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        />

                        <Grid container spacing={1.5}>
                            <Grid size={{ xs: 6 }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="number"
                                    label="Từ tháng (>=) *"
                                    value={form.minMonths}
                                    onChange={(e) =>
                                        setForm((prev) => ({ ...prev, minMonths: Number(e.target.value) }))
                                    }
                                    slotProps={{ htmlInput: { min: 0, step: 1 } }}
                                />
                            </Grid>
                            <Grid size={{ xs: 6 }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="number"
                                    label="Đến dưới tháng (<)"
                                    placeholder="Để trống = Không giới hạn"
                                    value={form.maxMonths ?? ""}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            maxMonths: e.target.value === "" ? null : Number(e.target.value),
                                        }))
                                    }
                                    slotProps={{ htmlInput: { min: 1, step: 1 } }}
                                />
                            </Grid>
                        </Grid>

                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            label="Mức thưởng (% lương cơ bản) *"
                            value={form.bonusPercentBaseSalary}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    bonusPercentBaseSalary: Number(e.target.value),
                                }))
                            }
                            slotProps={{ htmlInput: { min: 0, max: 500, step: 0.5 } }}
                        />

                        <TextField
                            fullWidth
                            size="small"
                            label="Ghi chú"
                            value={form.note ?? ""}
                            onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setFormOpen(false)} disabled={submitting} color="inherit" size="small">
                        Hủy
                    </Button>
                    <Button variant="contained" color="success" size="small" disabled={submitting} onClick={handleRequestSave}>
                        Tiếp tục lưu
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Confirm Lưu */}
            <PayrollConfirmDialog
                open={saveConfirmOpen}
                title={editingTier ? "Xác nhận cập nhật bậc thâm niên" : "Xác nhận tạo bậc thâm niên"}
                description="Vui lòng kiểm tra lại thông số bậc thưởng thâm niên:"
                details={[
                    { label: "Tên bậc", value: form.name },
                    { label: "Điều kiện", value: formatRangeLabel(form) },
                    { label: "Tỷ lệ thưởng", value: `${form.bonusPercentBaseSalary}% lương cơ bản` },
                ]}
                confirmLabel="Xác nhận lưu"
                confirmColor="success"
                submitting={submitting}
                onClose={() => setSaveConfirmOpen(false)}
                onConfirm={async () => {
                    await onUpsertTier(editingTier?.id ?? null, form);
                    setSaveConfirmOpen(false);
                    setFormOpen(false);
                }}
            />

            {/* Confirm Xóa */}
            <PayrollConfirmDialog
                open={Boolean(deleteTarget)}
                title="Xác nhận xóa bậc thâm niên"
                description={`Bạn có chắc muốn xóa bậc "${deleteTarget?.name}"?`}
                confirmLabel="Xóa bậc"
                confirmColor="error"
                submitting={submitting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={async () => {
                    if (!deleteTarget) return;
                    await onDeleteTier(deleteTarget.id);
                    setDeleteTarget(null);
                }}
            />
        </>
    );
}