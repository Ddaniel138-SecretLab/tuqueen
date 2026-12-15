"use client";

import { ChangeEvent, useMemo, useState } from "react";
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
    FormControl,
    FormControlLabel,
    Grid,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    SelectChangeEvent,
    Stack,
    Switch,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CalculateOutlinedIcon from "@mui/icons-material/CalculateOutlined";
import { formatVnd } from "@/app/helpers/payroll-rules";
import {
    COMMISSION_REVENUE_SOURCE_OPTIONS,
    COMMISSION_WORK_DAYS_MODE_OPTIONS,
    DEFAULT_COMMISSION_REVENUE_SOURCE,
    DEFAULT_COMMISSION_WORK_DAYS_MODE,
} from "@/app/helpers/commission/constants";
import { calculateMonthlyCommissions } from "@/app/helpers/commission/calculate-commission";
import {
    CommissionCalculationType,
    CommissionRevenueSource,
    CommissionRule,
    CommissionRuleUpsertPayload,
    CommissionWorkDaysMode,
} from "@/types/hr";
import { PayrollConfirmDialog } from "./PayrollConfirmDialog";

interface CommissionRuleFormDialogProps {
    open: boolean;
    editingRule: CommissionRule | null;
    presetPosition?: string;
    importedPositions: string[];
    configuredPositions: string[];
    submitting: boolean;
    onClose: () => void;
    onSubmit: (payload: CommissionRuleUpsertPayload, id?: string) => Promise<void>;
}

const REVENUE_THRESHOLD_PRESETS = [
    { label: "0đ (Không ngưỡng)", value: 0 },
    { label: "10 triệu", value: 10_000_000 },
    { label: "20 triệu", value: 20_000_000 },
    { label: "50 triệu", value: 50_000_000 },
    { label: "100 triệu", value: 100_000_000 },
    { label: "300 triệu", value: 300_000_000 },
] as const;

const RATE_PRESETS = [1, 2, 3, 5, 8, 10] as const;

const FIXED_AMOUNT_PRESETS = [
    { label: "500k", value: 500_000 },
    { label: "1 triệu", value: 1_000_000 },
    { label: "2 triệu", value: 2_000_000 },
    { label: "5 triệu", value: 5_000_000 },
] as const;

const MIN_WORK_DAYS_PRESETS = [15, 20, 22, 24, 26] as const;

interface InnerDialogProps extends Omit<CommissionRuleFormDialogProps, "open"> {
    isMobile: boolean;
    selectablePositions: string[];
    configuredSet: Set<string>;
}

function CommissionRuleFormDialogInner({
    editingRule,
    presetPosition,
    selectablePositions,
    configuredSet,
    submitting,
    isMobile,
    onClose,
    onSubmit,
}: InnerDialogProps) {
    const initialPosition = editingRule
        ? editingRule.position
        : presetPosition ||
        selectablePositions.find((pos) => !configuredSet.has(pos.toLowerCase())) ||
        "";

    const [position, setPosition] = useState<string>(initialPosition);
    const [revenueSource, setRevenueSource] = useState<CommissionRevenueSource>(
        editingRule?.revenueSource ?? DEFAULT_COMMISSION_REVENUE_SOURCE
    );
    const [calculationType, setCalculationType] = useState<CommissionCalculationType>(
        editingRule?.calculationType ?? "PERCENT_REVENUE"
    );
    const [commissionRate, setCommissionRate] = useState<string>(
        String(editingRule?.commissionRate ?? 0)
    );
    const [fixedAmount, setFixedAmount] = useState<string>(
        String(editingRule?.fixedAmount ?? 0)
    );
    const [minRevenueThreshold, setMinRevenueThreshold] = useState<string>(
        String(editingRule?.minRevenueThreshold ?? 0)
    );
    const [workDaysMode, setWorkDaysMode] = useState<CommissionWorkDaysMode>(
        editingRule?.workDaysMode ?? DEFAULT_COMMISSION_WORK_DAYS_MODE
    );
    const [minWorkDays, setMinWorkDays] = useState<string>(
        String(editingRule?.minWorkDays ?? 20)
    );
    const [note, setNote] = useState<string>(editingRule?.note ?? "");
    const [isActive, setIsActive] = useState<boolean>(editingRule?.isActive ?? true);
    const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

    const numericRate = Math.max(0, Number(commissionRate || 0));
    const numericFixed = Math.max(0, Math.round(Number(fixedAmount || 0)));
    const numericThreshold = Math.max(0, Math.round(Number(minRevenueThreshold || 0)));
    const numericMinWorkDays = Math.max(0, Number(minWorkDays || 0));

    const isDuplicateNew =
        !editingRule && Boolean(position) && configuredSet.has(position.trim().toLowerCase());
    const isInvalidRate = calculationType === "PERCENT_REVENUE" && numericRate > 100;
    const isInvalidWorkDays =
        workDaysMode === "MIN_THRESHOLD" &&
        (Number.isNaN(numericMinWorkDays) || numericMinWorkDays < 0 || numericMinWorkDays > 31);

    const canProceed =
        Boolean(position.trim()) &&
        !isDuplicateNew &&
        !isInvalidRate &&
        !isInvalidWorkDays &&
        !Number.isNaN(numericRate) &&
        !Number.isNaN(numericFixed) &&
        !Number.isNaN(numericThreshold);

    const selectedRevenueSourceMeta = useMemo(
        () => COMMISSION_REVENUE_SOURCE_OPTIONS.find((opt) => opt.value === revenueSource),
        [revenueSource]
    );

    const selectedWorkDaysMeta = useMemo(
        () => COMMISSION_WORK_DAYS_MODE_OPTIONS.find((opt) => opt.value === workDaysMode),
        [workDaysMode]
    );

    const buildPayload = (): CommissionRuleUpsertPayload => ({
        position: position.trim(),
        revenueSource,
        calculationType,
        commissionRate: calculationType === "PERCENT_REVENUE" ? numericRate : 0,
        fixedAmount: calculationType === "FIXED_AMOUNT" ? numericFixed : 0,
        minRevenueThreshold: numericThreshold,
        workDaysMode,
        minWorkDays: workDaysMode === "MIN_THRESHOLD" ? numericMinWorkDays : 0,
        note: note.trim() || null,
        isActive,
    });

    // Mô phỏng trực tiếp bằng helper trung tâm trên kỳ mẫu 30 ngày (công chuẩn = 26 công)
    const simulation = useMemo(() => {
        const sampleRevenue = Math.max(300_000_000, numericThreshold);
        const previewRule: CommissionRule = {
            id: "preview",
            ...buildPayload(),
            isActive: true,
        };

        const output = calculateMonthlyCommissions({
            yearMonth: "2026-11", // Tháng 30 ngày -> Công chuẩn = 26
            rules: [previewRule],
            revenues: {
                yearMonth: "2026-11",
                branchRevenues: { "Chi nhánh mẫu": sampleRevenue },
                companyTotalRevenueOverride: sampleRevenue,
            },
            employees: [
                {
                    employeeId: "sim-1",
                    employeeCode: "NV01",
                    fullName: "Thiếu công (24.5 công)",
                    position: previewRule.position || "Chức vụ mẫu",
                    branch: "Chi nhánh mẫu",
                    actualWorkDays: 24.5,
                    individualRevenue: sampleRevenue,
                },
                {
                    employeeId: "sim-2",
                    employeeCode: "NV02",
                    fullName: "Đủ công chuẩn (26 công)",
                    position: previewRule.position || "Chức vụ mẫu",
                    branch: "Chi nhánh mẫu",
                    actualWorkDays: 26,
                    individualRevenue: sampleRevenue,
                },
                {
                    employeeId: "sim-3",
                    employeeCode: "NV03",
                    fullName: "Tăng ca (28.5 công)",
                    position: previewRule.position || "Chức vụ mẫu",
                    branch: "Chi nhánh mẫu",
                    actualWorkDays: 28.5,
                    individualRevenue: sampleRevenue,
                },
            ],
        });

        return {
            sampleRevenue,
            standardWorkDays: output.standardWorkDays,
            rows: output.results,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        position,
        revenueSource,
        calculationType,
        numericRate,
        numericFixed,
        numericThreshold,
        workDaysMode,
        numericMinWorkDays,
    ]);

    const handleConfirmedSave = async () => {
        await onSubmit(buildPayload(), editingRule?.id);
        setConfirmOpen(false);
        onClose();
    };

    return (
        <>
            <Dialog
                open
                onClose={submitting ? undefined : onClose}
                maxWidth="md"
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
                        {editingRule ? "Cập nhật khung hoa hồng" : "Khai báo khung hoa hồng"}
                    </Typography>
                    <IconButton onClick={onClose} disabled={submitting} size="small" aria-label="Đóng">
                        <CloseRoundedIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
                    {selectablePositions.length === 0 ? (
                        <Alert severity="warning" sx={{ borderRadius: 2 }}>
                            Chưa có dữ liệu chức vụ nào từ danh sách nhân viên. Vui lòng import hoặc thêm nhân
                            viên trước khi khai báo khung hoa hồng.
                        </Alert>
                    ) : (
                        <Grid container spacing={2}>
                            {/* 1. Chức vụ */}
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <FormControl fullWidth size="small" required disabled={Boolean(editingRule)}>
                                    <InputLabel id="commission-position-select-label">
                                        Chức vụ (từ danh sách nhân viên)
                                    </InputLabel>
                                    <Select<string>
                                        labelId="commission-position-select-label"
                                        label="Chức vụ (từ danh sách nhân viên)"
                                        value={position}
                                        onChange={(e: SelectChangeEvent<string>) => setPosition(e.target.value)}
                                    >
                                        {selectablePositions.map((pos) => {
                                            const alreadyConfigured =
                                                !editingRule && configuredSet.has(pos.toLowerCase());
                                            return (
                                                <MenuItem key={pos} value={pos} disabled={alreadyConfigured}>
                                                    <Stack
                                                        direction="row"
                                                        spacing={1}
                                                        sx={{
                                                            width: "100%",
                                                            justifyContent: "space-between",
                                                            alignItems: "center",
                                                        }}
                                                    >
                                                        <span>{pos}</span>
                                                        {alreadyConfigured && (
                                                            <Typography variant="caption" color="text.secondary">
                                                                (Đã khai báo)
                                                            </Typography>
                                                        )}
                                                    </Stack>
                                                </MenuItem>
                                            );
                                        })}
                                    </Select>
                                </FormControl>
                            </Grid>

                            {/* 2. Nguồn doanh thu áp dụng cho chức vụ này */}
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <FormControl fullWidth size="small">
                                    <InputLabel id="commission-revenue-source-label">
                                        Nguồn doanh thu áp dụng
                                    </InputLabel>
                                    <Select<CommissionRevenueSource>
                                        labelId="commission-revenue-source-label"
                                        label="Nguồn doanh thu áp dụng"
                                        value={revenueSource}
                                        onChange={(e: SelectChangeEvent<CommissionRevenueSource>) =>
                                            setRevenueSource(e.target.value as CommissionRevenueSource)
                                        }
                                    >
                                        {COMMISSION_REVENUE_SOURCE_OPTIONS.map((opt) => (
                                            <MenuItem key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>

                            {selectedRevenueSourceMeta && (
                                <Grid size={{ xs: 12 }}>
                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ display: "block", mt: -0.75 }}
                                    >
                                        • {selectedRevenueSourceMeta.description}
                                    </Typography>
                                </Grid>
                            )}

                            {/* 3. Hình thức tính & Mức hưởng */}
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <FormControl fullWidth size="small">
                                    <InputLabel id="commission-calc-type-label">Hình thức trích quỹ</InputLabel>
                                    <Select<CommissionCalculationType>
                                        labelId="commission-calc-type-label"
                                        label="Hình thức trích quỹ"
                                        value={calculationType}
                                        onChange={(e: SelectChangeEvent<CommissionCalculationType>) =>
                                            setCalculationType(e.target.value as CommissionCalculationType)
                                        }
                                    >
                                        <MenuItem value="PERCENT_REVENUE">Phần trăm (%) doanh thu</MenuItem>
                                        <MenuItem value="FIXED_AMOUNT">Mức quỹ cố định (VNĐ)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>

                            <Grid size={{ xs: 12, sm: 6 }}>
                                {calculationType === "PERCENT_REVENUE" ? (
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        label="Tỷ lệ trích hoa hồng"
                                        error={isInvalidRate}
                                        helperText={isInvalidRate ? "Tỷ lệ không vượt quá 100%" : undefined}
                                        value={commissionRate}
                                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                            setCommissionRate(e.target.value)
                                        }
                                        slotProps={{
                                            htmlInput: { min: 0, max: 100, step: 0.1 },
                                            input: {
                                                endAdornment: <InputAdornment position="end">%</InputAdornment>,
                                            },
                                        }}
                                    />
                                ) : (
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        label="Số tiền quỹ hoa hồng"
                                        helperText={
                                            numericFixed > 0 ? `Hiển thị: ${formatVnd(numericFixed)}` : undefined
                                        }
                                        value={fixedAmount}
                                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                            setFixedAmount(e.target.value)
                                        }
                                        slotProps={{
                                            htmlInput: { min: 0, step: 10000 },
                                            input: {
                                                endAdornment: <InputAdornment position="end">đ</InputAdornment>,
                                            },
                                        }}
                                    />
                                )}
                            </Grid>

                            <Grid size={{ xs: 12 }}>
                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center" }}>
                                    <Typography variant="caption" color="text.secondary">
                                        Gợi ý mức:
                                    </Typography>
                                    {calculationType === "PERCENT_REVENUE"
                                        ? RATE_PRESETS.map((rate) => (
                                            <Chip
                                                key={rate}
                                                size="small"
                                                label={`${rate}%`}
                                                variant={numericRate === rate ? "filled" : "outlined"}
                                                color={numericRate === rate ? "primary" : "default"}
                                                onClick={() => setCommissionRate(String(rate))}
                                            />
                                        ))
                                        : FIXED_AMOUNT_PRESETS.map((preset) => (
                                            <Chip
                                                key={preset.value}
                                                size="small"
                                                label={preset.label}
                                                variant={numericFixed === preset.value ? "filled" : "outlined"}
                                                color={numericFixed === preset.value ? "primary" : "default"}
                                                onClick={() => setFixedAmount(String(preset.value))}
                                            />
                                        ))}
                                </Box>
                            </Grid>

                            {/* 4. Ngưỡng doanh thu tối thiểu */}
                            <Grid size={{ xs: 12 }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="number"
                                    label="Ngưỡng doanh thu tối thiểu để mở quỹ (VNĐ)"
                                    helperText={
                                        numericThreshold === 0
                                            ? "0 đ — Tính hoa hồng ngay từ đồng doanh thu đầu tiên"
                                            : `Đang chọn: ${formatVnd(numericThreshold)}`
                                    }
                                    value={minRevenueThreshold}
                                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        setMinRevenueThreshold(e.target.value)
                                    }
                                    slotProps={{
                                        htmlInput: { min: 0, step: 100000 },
                                        input: {
                                            endAdornment: <InputAdornment position="end">đ</InputAdornment>,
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
                                        Gợi ý ngưỡng:
                                    </Typography>
                                    {REVENUE_THRESHOLD_PRESETS.map((preset) => (
                                        <Chip
                                            key={preset.value}
                                            size="small"
                                            label={preset.label}
                                            variant={numericThreshold === preset.value ? "filled" : "outlined"}
                                            color={numericThreshold === preset.value ? "primary" : "default"}
                                            onClick={() => setMinRevenueThreshold(String(preset.value))}
                                        />
                                    ))}
                                </Box>
                            </Grid>

                            {/* 5. Điều kiện ngày công thực tế & tăng ca */}
                            <Grid size={{ xs: 12 }}>
                                <FormControl fullWidth size="small">
                                    <InputLabel id="commission-workdays-mode-label">
                                        Cách chia quỹ theo ngày công thực tế &amp; tăng ca
                                    </InputLabel>
                                    <Select<CommissionWorkDaysMode>
                                        labelId="commission-workdays-mode-label"
                                        label="Cách chia quỹ theo ngày công thực tế & tăng ca"
                                        value={workDaysMode}
                                        onChange={(e: SelectChangeEvent<CommissionWorkDaysMode>) =>
                                            setWorkDaysMode(e.target.value as CommissionWorkDaysMode)
                                        }
                                    >
                                        {COMMISSION_WORK_DAYS_MODE_OPTIONS.map((opt) => (
                                            <MenuItem key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                {selectedWorkDaysMeta && (
                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ display: "block", mt: 0.75 }}
                                    >
                                        • {selectedWorkDaysMeta.description}
                                    </Typography>
                                )}
                            </Grid>

                            {workDaysMode === "MIN_THRESHOLD" && (
                                <Grid size={{ xs: 12 }}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        label="Số ngày công tối thiểu trong tháng"
                                        error={isInvalidWorkDays}
                                        helperText={
                                            isInvalidWorkDays
                                                ? "Số ngày công phải nằm trong khoảng 0 – 31 ngày"
                                                : "Nhân viên đạt từ mức công này trở lên mới được tham gia chia quỹ"
                                        }
                                        value={minWorkDays}
                                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                            setMinWorkDays(e.target.value)
                                        }
                                        slotProps={{
                                            htmlInput: { min: 0, max: 31, step: 0.5 },
                                            input: {
                                                endAdornment: <InputAdornment position="end">công</InputAdornment>,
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
                                            Gợi ý ngày công:
                                        </Typography>
                                        {MIN_WORK_DAYS_PRESETS.map((days) => (
                                            <Chip
                                                key={days}
                                                size="small"
                                                label={`${days} công`}
                                                variant={numericMinWorkDays === days ? "filled" : "outlined"}
                                                color={numericMinWorkDays === days ? "primary" : "default"}
                                                onClick={() => setMinWorkDays(String(days))}
                                            />
                                        ))}
                                    </Box>
                                </Grid>
                            )}

                            {/* 6. Khung mô phỏng nhanh kết quả thực tế */}
                            <Grid size={{ xs: 12 }}>
                                <Paper
                                    variant="outlined"
                                    sx={{
                                        p: 1.5,
                                        borderRadius: 2.5,
                                        bgcolor: "#f8fafc",
                                        borderColor: "divider",
                                    }}
                                >
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.75 }}>
                                        <CalculateOutlinedIcon fontSize="small" color="primary" />
                                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                            Mô phỏng nhanh (Giả định doanh thu {formatVnd(simulation.sampleRevenue)},{" "}
                                            {revenueSource === "INDIVIDUAL_REVENUE"
                                                ? "tính trên doanh số cá nhân"
                                                : "nhóm có 3 nhân sự cùng chức vụ"}
                                            , công chuẩn {simulation.standardWorkDays} ngày):
                                        </Typography>
                                    </Stack>
                                    <Divider sx={{ mb: 1 }} />
                                    <Stack spacing={0.5}>
                                        {simulation.rows.map((row, idx) => {
                                            const labels = [
                                                "NV thiếu công (24.5 công)",
                                                "NV đủ công chuẩn (26 công)",
                                                "NV tăng ca vượt chuẩn (28.5 công)",
                                            ];
                                            return (
                                                <Stack
                                                    key={row.employeeId}
                                                    direction="row"
                                                    sx={{ justifyContent: "space-between", alignItems: "center" }}
                                                >
                                                    <Typography variant="caption" color="text.secondary">
                                                        • {labels[idx]}:
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                                        {formatVnd(row.commissionAmount)}
                                                    </Typography>
                                                </Stack>
                                            );
                                        })}
                                    </Stack>
                                </Paper>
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

                            <Grid size={{ xs: 12 }}>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={isActive}
                                            onChange={(_, checked) => setIsActive(checked)}
                                        />
                                    }
                                    label="Đang áp dụng khung hoa hồng này"
                                />
                            </Grid>
                        </Grid>
                    )}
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
                        disabled={submitting || !canProceed}
                        onClick={() => setConfirmOpen(true)}
                        sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                        {editingRule ? "Lưu thay đổi" : "Tạo khung hoa hồng"}
                    </Button>
                </DialogActions>
            </Dialog>

            <PayrollConfirmDialog
                open={confirmOpen}
                title={
                    editingRule
                        ? "Xác nhận cập nhật khung hoa hồng"
                        : "Xác nhận tạo khung hoa hồng mới"
                }
                description="Vui lòng kiểm tra lại thông số chính sách hoa hồng trước khi lưu:"
                details={[
                    { label: "Chức vụ", value: position },
                    {
                        label: "Nguồn doanh thu",
                        value: selectedRevenueSourceMeta?.label ?? revenueSource,
                    },
                    {
                        label: "Mức trích quỹ",
                        value:
                            calculationType === "PERCENT_REVENUE"
                                ? `${numericRate}% doanh thu`
                                : `${formatVnd(numericFixed)} cố định`,
                    },
                    {
                        label: "Ngưỡng doanh thu tối thiểu",
                        value:
                            numericThreshold === 0 ? "Không áp ngưỡng (0 đ)" : formatVnd(numericThreshold),
                    },
                    {
                        label: "Cách chia & Ngày công",
                        value: selectedWorkDaysMeta?.shortLabel ?? workDaysMode,
                    },
                    {
                        label: "Trạng thái",
                        value: isActive ? "Đang áp dụng" : "Tạm ngưng (tạm tính 0 đ)",
                    },
                ]}
                confirmLabel={editingRule ? "Xác nhận cập nhật" : "Xác nhận tạo"}
                submitting={submitting}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmedSave}
            />
        </>
    );
}

export function CommissionRuleFormDialog({
    open,
    editingRule,
    presetPosition,
    importedPositions,
    configuredPositions,
    submitting,
    onClose,
    onSubmit,
}: CommissionRuleFormDialogProps) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const configuredSet = useMemo(
        () => new Set(configuredPositions.map((p) => p.trim().toLowerCase())),
        [configuredPositions]
    );

    const selectablePositions = useMemo(() => {
        const merged = new Set(importedPositions);
        if (editingRule?.position) {
            merged.add(editingRule.position);
        }
        return Array.from(merged).sort((a, b) => a.localeCompare(b, "vi"));
    }, [importedPositions, editingRule]);

    if (!open) return null;

    return (
        <CommissionRuleFormDialogInner
            key={`${editingRule?.id ?? "create"}-${presetPosition ?? ""}`}
            editingRule={editingRule}
            presetPosition={presetPosition}
            importedPositions={importedPositions}
            configuredPositions={configuredPositions}
            selectablePositions={selectablePositions}
            configuredSet={configuredSet}
            submitting={submitting}
            isMobile={isMobile}
            onClose={onClose}
            onSubmit={onSubmit}
        />
    );
}