"use client";

import {
    Alert,
    Box,
    FormControl,
    Grid,
    InputLabel,
    MenuItem,
    Select,
    SelectChangeEvent,
    Typography,
} from "@mui/material";
import {
    formatIsoDateVi,
    resolveCycleIsoDate,
} from "@/app/helpers/payroll-rules";
import { PayrollPolicySettings, ScheduleMonthOffset } from "@/types/hr";

interface CommissionScheduleSectionProps {
    draft: PayrollPolicySettings;
    previewMonth: string;
    onChange: (patch: Partial<PayrollPolicySettings>) => void;
}

const DAY_OPTIONS = [
    { value: 31, label: "Ngày cuối tháng (28/29/30/31)" },
    ...Array.from({ length: 28 }, (_, i) => ({
        value: i + 1,
        label: `Ngày ${i + 1}`,
    })),
];

export function CommissionScheduleSection({
    draft,
    previewMonth,
    onChange,
}: CommissionScheduleSectionProps) {
    const cutoffIso = resolveCycleIsoDate(
        previewMonth,
        draft.commissionCutoffDay,
        draft.commissionCutoffMonthOffset
    );
    const payoutIso = resolveCycleIsoDate(
        previewMonth,
        draft.commissionPayoutDay,
        draft.commissionPayoutMonthOffset
    );
    const isPayoutBeforeCutoff = payoutIso < cutoffIso;

    return (
        <Box
            sx={{
                p: { xs: 1.5, sm: 2 },
                borderRadius: 2.5,
                bgcolor: "#f8fafc",
                border: "1px solid",
                borderColor: "divider",
            }}
        >
            <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700, mb: 1.5 }}>
                1. Lịch chốt Snapshot &amp; Thanh toán Khung Hoa Hồng
            </Typography>

            <Grid container spacing={1.5}>
                <Grid size={{ xs: 6, sm: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="comm-cutoff-day-label">Ngày chốt (Cut-off)</InputLabel>
                        <Select<number>
                            labelId="comm-cutoff-day-label"
                            label="Ngày chốt (Cut-off)"
                            value={draft.commissionCutoffDay}
                            onChange={(e: SelectChangeEvent<number>) =>
                                onChange({ commissionCutoffDay: Number(e.target.value) })
                            }
                        >
                            {DAY_OPTIONS.map((opt) => (
                                <MenuItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="comm-cutoff-offset-label">Kỳ chốt hoa hồng</InputLabel>
                        <Select<ScheduleMonthOffset>
                            labelId="comm-cutoff-offset-label"
                            label="Kỳ chốt hoa hồng"
                            value={draft.commissionCutoffMonthOffset}
                            onChange={(e: SelectChangeEvent<ScheduleMonthOffset>) =>
                                onChange({
                                    commissionCutoffMonthOffset: Number(e.target.value) as ScheduleMonthOffset,
                                })
                            }
                        >
                            <MenuItem value={0}>Trong tháng lương (T)</MenuItem>
                            <MenuItem value={1}>Tháng kế tiếp (T+1)</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="comm-payout-day-label">Ngày thanh toán</InputLabel>
                        <Select<number>
                            labelId="comm-payout-day-label"
                            label="Ngày thanh toán"
                            value={draft.commissionPayoutDay}
                            onChange={(e: SelectChangeEvent<number>) =>
                                onChange({ commissionPayoutDay: Number(e.target.value) })
                            }
                        >
                            {DAY_OPTIONS.map((opt) => (
                                <MenuItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="comm-payout-offset-label">Kỳ chi trả</InputLabel>
                        <Select<ScheduleMonthOffset>
                            labelId="comm-payout-offset-label"
                            label="Kỳ chi trả"
                            value={draft.commissionPayoutMonthOffset}
                            onChange={(e: SelectChangeEvent<ScheduleMonthOffset>) =>
                                onChange({
                                    commissionPayoutMonthOffset: Number(e.target.value) as ScheduleMonthOffset,
                                })
                            }
                        >
                            <MenuItem value={0}>Trong tháng lương (T)</MenuItem>
                            <MenuItem value={1}>Tháng kế tiếp (T+1)</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>
            </Grid>

            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                Mô phỏng kỳ <strong>{previewMonth}</strong>: Chốt snapshot hoa hồng ngày{" "}
                <strong>{formatIsoDateVi(cutoffIso)}</strong> • Thanh toán dự kiến ngày{" "}
                <strong>{formatIsoDateVi(payoutIso)}</strong>.
            </Typography>

            {isPayoutBeforeCutoff && (
                <Alert severity="warning" sx={{ mt: 1, py: 0, fontSize: "0.75rem" }}>
                    Ngày thanh toán hoa hồng đang sớm hơn ngày chốt (Cut-off).
                </Alert>
            )}
        </Box>
    );
}