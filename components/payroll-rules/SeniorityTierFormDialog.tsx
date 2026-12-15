/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Grid,
    IconButton,
    InputAdornment,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import {
    findOverlappingSeniorityTier,
    formatVnd,
} from "@/app/helpers/payroll-rules";
import { SeniorityTier, SeniorityTierUpsertPayload } from "@/types/hr";
import { PayrollConfirmDialog } from "./PayrollConfirmDialog";

interface SeniorityTierFormDialogProps {
    open: boolean;
    editingTier: SeniorityTier | null;
    existingTiers: SeniorityTier[];
    submitting: boolean;
    onClose: () => void;
    onSubmit: (payload: SeniorityTierUpsertPayload, id?: string) => Promise<void>;
}

const BONUS_PERCENT_PRESETS = [1, 2, 3, 5, 7, 10, 15] as const;

export function SeniorityTierFormDialog({
    open,
    editingTier,
    existingTiers,
    submitting,
    onClose,
    onSubmit,
}: SeniorityTierFormDialogProps) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const [name, setName] = useState<string>("");
    const [minMonths, setMinMonths] = useState<string>("0");
    const [maxMonths, setMaxMonths] = useState<string>("6");
    const [unlimitedMax, setUnlimitedMax] = useState<boolean>(false);
    const [bonusPercentBaseSalary, setBonusPercentBaseSalary] = useState<string>("0");
    const [note, setNote] = useState<string>("");
    const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setConfirmOpen(false);
        if (editingTier) {
            setName(editingTier.name);
            setMinMonths(String(editingTier.minMonths));
            setUnlimitedMax(editingTier.maxMonths === null);
            setMaxMonths(editingTier.maxMonths === null ? "" : String(editingTier.maxMonths));
            setBonusPercentBaseSalary(String(editingTier.bonusPercentBaseSalary));
            setNote(editingTier.note || "");
        } else {
            const boundedMaxes = existingTiers
                .map((t) => t.maxMonths)
                .filter((m): m is number => m !== null);
            const suggestedStart = boundedMaxes.length > 0 ? Math.max(...boundedMaxes) : 0;
            setName("");
            setMinMonths(String(suggestedStart));
            setUnlimitedMax(false);
            setMaxMonths(String(suggestedStart + 6));
            setBonusPercentBaseSalary("0");
            setNote("");
        }
    }, [open, editingTier, existingTiers]);

    const parsedMin = Math.max(0, Math.floor(Number(minMonths || 0)));
    const parsedMax = unlimitedMax ? null : Math.floor(Number(maxMonths || 0));
    const numericBonusPercent = Math.max(0, Number(bonusPercentBaseSalary || 0));

    const invalidRange = parsedMax !== null && parsedMax <= parsedMin;
    const invalidPercent = numericBonusPercent > 100 || Number.isNaN(numericBonusPercent);

    const overlappingTier = useMemo(() => {
        if (invalidRange) return null;
        return findOverlappingSeniorityTier(
            { minMonths: parsedMin, maxMonths: parsedMax },
            existingTiers,
            editingTier?.id
        );
    }, [invalidRange, parsedMin, parsedMax, existingTiers, editingTier]);

    const canProceed =
        Boolean(name.trim()) &&
        !invalidRange &&
        !invalidPercent &&
        !overlappingTier;

    const rangeText =
        parsedMax === null
            ? `Từ ${parsedMin} tháng trở lên`
            : `Từ ${parsedMin} đến dưới ${parsedMax} tháng`;

    const handleConfirmedSave = async () => {
        await onSubmit(
            {
                name: name.trim(),
                minMonths: parsedMin,
                maxMonths: parsedMax,
                bonusPercentBaseSalary: numericBonusPercent,
                note: note.trim() || null,
            },
            editingTier?.id
        );
        setConfirmOpen(false);
        onClose();
    };

    return (
        <>
            <Dialog
                open={open}
                onClose={onClose}
                maxWidth="sm"
                fullWidth
                fullScreen={isMobile}
                slotProps={{
                    paper: {
                        sx: { borderRadius: isMobile ? 0 : 3.5, overflow: "hidden" },
                    },
                }}
            >
                <DialogTitle
                    component="div"
                    sx={{
                        px: { xs: 2, sm: 3 },
                        py: 1.75,
                        bgcolor: "grey.50",
                        borderBottom: "1px solid",
                        borderColor: "divider",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                    }}
                >
                    <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
                        {editingTier ? "Cập nhật bậc thâm niên" : "Thêm bậc thâm niên mới"}
                    </Typography>
                    <IconButton onClick={onClose} size="small" aria-label="Đóng">
                        <CloseRoundedIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                required
                                size="small"
                                label="Tên bậc thâm niên"
                                placeholder="VD: Từ 6 đến dưới 12 tháng"
                                value={name}
                                onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label="Từ tháng (≥)"
                                value={minMonths}
                                onChange={(e: ChangeEvent<HTMLInputElement>) => setMinMonths(e.target.value)}
                                slotProps={{
                                    input: {
                                        endAdornment: <InputAdornment position="end">tháng</InputAdornment>,
                                    },
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label="Đến dưới tháng (<)"
                                disabled={unlimitedMax}
                                error={invalidRange}
                                helperText={invalidRange ? "Phải lớn hơn số tháng bắt đầu" : undefined}
                                value={unlimitedMax ? "" : maxMonths}
                                onChange={(e: ChangeEvent<HTMLInputElement>) => setMaxMonths(e.target.value)}
                                slotProps={{
                                    input: {
                                        endAdornment: <InputAdornment position="end">tháng</InputAdornment>,
                                    },
                                }}
                            />
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        size="small"
                                        checked={unlimitedMax}
                                        onChange={(_, checked) => setUnlimitedMax(checked)}
                                    />
                                }
                                label={<Typography variant="caption">Không giới hạn trên (trở lên)</Typography>}
                            />
                        </Grid>

                        {overlappingTier && (
                            <Grid size={{ xs: 12 }}>
                                <Alert severity="error" sx={{ borderRadius: 2 }}>
                                    Khoảng tháng đang chọn bị trùng với bậc <strong>{overlappingTier.name}</strong> (
                                    {overlappingTier.minMonths} –{" "}
                                    {overlappingTier.maxMonths === null
                                        ? "trở lên"
                                        : `dưới ${overlappingTier.maxMonths}`}{" "}
                                    tháng).
                                </Alert>
                            </Grid>
                        )}

                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                required
                                size="small"
                                type="number"
                                label="Thưởng thêm theo % lương cơ bản"
                                error={invalidPercent}
                                helperText={
                                    invalidPercent
                                        ? "Tỷ lệ không vượt quá 100%"
                                        : numericBonusPercent > 0
                                            ? `Ví dụ lương cơ bản 10.000.000 đ → thưởng thêm ${formatVnd(Math.round(10_000_000 * (numericBonusPercent / 100)))}/tháng`
                                            : "Nhập tỷ lệ % thưởng tính trên lương cơ bản"
                                }
                                value={bonusPercentBaseSalary}
                                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                    setBonusPercentBaseSalary(e.target.value)
                                }
                                slotProps={{
                                    input: {
                                        endAdornment: <InputAdornment position="end">% lương CB</InputAdornment>,
                                    },
                                }}
                            />

                            <Box
                                sx={{
                                    mt: 1,
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: 0.75,
                                    alignItems: "center",
                                }}
                            >
                                <Typography variant="caption" color="text.secondary">
                                    Gợi ý mức thưởng:
                                </Typography>
                                {BONUS_PERCENT_PRESETS.map((pct) => (
                                    <Chip
                                        key={pct}
                                        size="small"
                                        label={`${pct}%`}
                                        variant={numericBonusPercent === pct ? "filled" : "outlined"}
                                        color={numericBonusPercent === pct ? "success" : "default"}
                                        onClick={() => setBonusPercentBaseSalary(String(pct))}
                                    />
                                ))}
                            </Box>
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                size="small"
                                multiline
                                minRows={2}
                                label="Ghi chú (tùy chọn)"
                                value={note}
                                onChange={(e: ChangeEvent<HTMLInputElement>) => setNote(e.target.value)}
                            />
                        </Grid>
                    </Grid>
                </DialogContent>

                <DialogActions
                    sx={{
                        px: { xs: 2, sm: 3 },
                        py: 1.5,
                        flexDirection: { xs: "column-reverse", sm: "row" },
                        gap: 1,
                    }}
                >
                    <Button
                        onClick={onClose}
                        disabled={submitting}
                        color="inherit"
                        sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                        Hủy
                    </Button>
                    <Button
                        variant="contained"
                        color="success"
                        disabled={submitting || !canProceed}
                        onClick={() => setConfirmOpen(true)}
                        sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                        {editingTier ? "Lưu thay đổi" : "Thêm bậc thâm niên"}
                    </Button>
                </DialogActions>
            </Dialog>

            <PayrollConfirmDialog
                open={confirmOpen}
                title={
                    editingTier
                        ? "Xác nhận cập nhật bậc thâm niên"
                        : "Xác nhận thêm bậc thâm niên mới"
                }
                description="Vui lòng kiểm tra lại thông số bậc thâm niên trước khi lưu:"
                details={[
                    { label: "Tên bậc", value: name.trim() },
                    { label: "Khoảng thời gian", value: rangeText },
                    { label: "Mức thưởng thâm niên", value: `+${numericBonusPercent}% lương cơ bản` },
                ]}
                confirmLabel={editingTier ? "Xác nhận cập nhật" : "Xác nhận thêm"}
                confirmColor="success"
                submitting={submitting}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmedSave}
            />
        </>
    );
}