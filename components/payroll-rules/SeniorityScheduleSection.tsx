"use client";

import {
    Alert,
    Box,
    Divider,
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
import {
    PayrollPolicySettings,
    ScheduleMonthOffset,
    SeniorityBaseDateType,
    SeniorityCountingMode,
    SeniorityRejoinPolicy,
    SeniorityResignedPolicy,
} from "@/types/hr";

interface SeniorityScheduleSectionProps {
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

export function SeniorityScheduleSection({
    draft,
    previewMonth,
    onChange,
}: SeniorityScheduleSectionProps) {
    const cutoffIso = resolveCycleIsoDate(
        previewMonth,
        draft.seniorityCutoffDay,
        draft.seniorityCutoffMonthOffset
    );
    const payoutIso = resolveCycleIsoDate(
        previewMonth,
        draft.seniorityPayoutDay,
        draft.seniorityPayoutMonthOffset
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
            <Typography variant="subtitle2" color="success.main" sx={{ fontWeight: 700, mb: 1.5 }}>
                2. Lịch chốt Snapshot, Thanh toán &amp; Mốc tính Thưởng Thâm Niên
            </Typography>

            <Grid container spacing={1.5}>
                <Grid size={{ xs: 6, sm: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="sen-cutoff-day-label">Ngày chốt (Cut-off)</InputLabel>
                        <Select<number>
                            labelId="sen-cutoff-day-label"
                            label="Ngày chốt (Cut-off)"
                            value={draft.seniorityCutoffDay}
                            onChange={(e: SelectChangeEvent<number>) =>
                                onChange({ seniorityCutoffDay: Number(e.target.value) })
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
                        <InputLabel id="sen-cutoff-offset-label">Kỳ chốt thâm niên</InputLabel>
                        <Select<ScheduleMonthOffset>
                            labelId="sen-cutoff-offset-label"
                            label="Kỳ chốt thâm niên"
                            value={draft.seniorityCutoffMonthOffset}
                            onChange={(e: SelectChangeEvent<ScheduleMonthOffset>) =>
                                onChange({
                                    seniorityCutoffMonthOffset: Number(e.target.value) as ScheduleMonthOffset,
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
                        <InputLabel id="sen-payout-day-label">Ngày thanh toán</InputLabel>
                        <Select<number>
                            labelId="sen-payout-day-label"
                            label="Ngày thanh toán"
                            value={draft.seniorityPayoutDay}
                            onChange={(e: SelectChangeEvent<number>) =>
                                onChange({ seniorityPayoutDay: Number(e.target.value) })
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
                        <InputLabel id="sen-payout-offset-label">Kỳ chi trả</InputLabel>
                        <Select<ScheduleMonthOffset>
                            labelId="sen-payout-offset-label"
                            label="Kỳ chi trả"
                            value={draft.seniorityPayoutMonthOffset}
                            onChange={(e: SelectChangeEvent<ScheduleMonthOffset>) =>
                                onChange({
                                    seniorityPayoutMonthOffset: Number(e.target.value) as ScheduleMonthOffset,
                                })
                            }
                        >
                            <MenuItem value={0}>Trong tháng lương (T)</MenuItem>
                            <MenuItem value={1}>Tháng kế tiếp (T+1)</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 12 }}>
                    <Divider sx={{ my: 0.25 }} />
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="sen-base-date-label">Mốc bắt đầu tính</InputLabel>
                        <Select<SeniorityBaseDateType>
                            labelId="sen-base-date-label"
                            label="Mốc bắt đầu tính"
                            value={draft.seniorityBaseDate}
                            onChange={(e: SelectChangeEvent<SeniorityBaseDateType>) =>
                                onChange({ seniorityBaseDate: e.target.value as SeniorityBaseDateType })
                            }
                        >
                            <MenuItem value="joinDate">Ngày gia nhập công ty</MenuItem>
                            <MenuItem value="officialJoinDate">Ngày ký chính thức</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="sen-counting-label">Cách đếm số tháng</InputLabel>
                        <Select<SeniorityCountingMode>
                            labelId="sen-counting-label"
                            label="Cách đếm số tháng"
                            value={draft.seniorityCountingMode}
                            onChange={(e: SelectChangeEvent<SeniorityCountingMode>) =>
                                onChange({ seniorityCountingMode: e.target.value as SeniorityCountingMode })
                            }
                        >
                            <MenuItem value="EXACT_DAY">Đủ ngày tròn tháng</MenuItem>
                            <MenuItem value="CALENDAR_MONTH">Theo tháng dương lịch</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="sen-rejoin-label">Khi gia nhập lại</InputLabel>
                        <Select<SeniorityRejoinPolicy>
                            labelId="sen-rejoin-label"
                            label="Khi gia nhập lại"
                            value={draft.seniorityRejoinPolicy}
                            onChange={(e: SelectChangeEvent<SeniorityRejoinPolicy>) =>
                                onChange({ seniorityRejoinPolicy: e.target.value as SeniorityRejoinPolicy })
                            }
                        >
                            <MenuItem value="rejoin_reset">Tính lại từ ngày vào lại</MenuItem>
                            <MenuItem value="keep_original">Giữ nguyên mốc ban đầu</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <FormControl fullWidth size="small" sx={{ bgcolor: "background.paper" }}>
                        <InputLabel id="sen-resigned-label">Nghỉ việc trong kỳ</InputLabel>
                        <Select<SeniorityResignedPolicy>
                            labelId="sen-resigned-label"
                            label="Nghỉ việc trong kỳ"
                            value={draft.seniorityResignedPolicy}
                            onChange={(e: SelectChangeEvent<SeniorityResignedPolicy>) =>
                                onChange({ seniorityResignedPolicy: e.target.value as SeniorityResignedPolicy })
                            }
                        >
                            <MenuItem value="exclude_resigned">Không thưởng nếu nghỉ trước chốt</MenuItem>
                            <MenuItem value="paid_if_eligible">Vẫn thưởng nếu đủ tháng</MenuItem>
                        </Select>
                    </FormControl>
                </Grid>
            </Grid>

            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                Mô phỏng kỳ <strong>{previewMonth}</strong>: Chốt số tháng thâm niên đến hết ngày{" "}
                <strong>{formatIsoDateVi(cutoffIso)}</strong> • Thanh toán dự kiến ngày{" "}
                <strong>{formatIsoDateVi(payoutIso)}</strong>.
            </Typography>

            {isPayoutBeforeCutoff && (
                <Alert severity="warning" sx={{ mt: 1, py: 0, fontSize: "0.75rem" }}>
                    Ngày thanh toán thưởng thâm niên đang sớm hơn ngày chốt (Cut-off).
                </Alert>
            )}
        </Box>
    );
}