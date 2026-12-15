"use client";

import { useState } from "react";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";
import {
    formatDayOptionLabel,
    formatIsoDateVi,
    resolveMonthScheduleDates,
} from "@/app/helpers/payroll-rules";
import { PayrollPolicySettings } from "@/types/hr";
import { CommissionScheduleSection } from "./CommissionScheduleSection";
import { SeniorityScheduleSection } from "./SeniorityScheduleSection";
import { PayrollConfirmDialog } from "./PayrollConfirmDialog";

interface SeniorityPolicyCardProps {
    policy: PayrollPolicySettings;
    submitting: boolean;
    previewMonth: string;
    onSavePolicy: (nextPolicy: PayrollPolicySettings) => Promise<void>;
}

export function SeniorityPolicyCard({
    policy,
    submitting,
    onSavePolicy,
    previewMonth,
}: SeniorityPolicyCardProps) {
    const [draft, setDraft] = useState<PayrollPolicySettings>(policy);
    const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

    const isDirty = JSON.stringify(draft) !== JSON.stringify(policy);
    const dates = resolveMonthScheduleDates(previewMonth, draft);
    const hasChronologyWarning =
        dates.commissionPayoutDate < dates.commissionCutoffDate ||
        dates.seniorityPayoutDate < dates.seniorityCutoffDate;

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
                                bgcolor: "info.main",
                                color: "info.contrastText",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                            }}
                        >
                            <EventAvailableRoundedIcon fontSize="small" />
                        </Box>
                        <Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                Lịch Chốt Snapshot, Ngày Thanh Toán &amp; Mốc Thâm Niên
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Tách riêng ngày chốt &amp; ngày trả cho Hoa hồng và Thâm niên (hỗ trợ đủ tháng 28/29/30/31 ngày)
                            </Typography>
                        </Box>
                    </Stack>

                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<SaveRoundedIcon />}
                        disabled={submitting || !isDirty}
                        onClick={() => setConfirmOpen(true)}
                        sx={{ width: { xs: "100%", sm: "auto" } }}
                    >
                        Lưu cấu hình lịch
                    </Button>
                </Stack>

                <Stack spacing={2}>
                    <CommissionScheduleSection
                        draft={draft}
                        previewMonth={previewMonth}
                        onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
                    />
                    <SeniorityScheduleSection
                        draft={draft}
                        previewMonth={previewMonth}
                        onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
                    />
                </Stack>
            </Paper>

            <PayrollConfirmDialog
                open={confirmOpen}
                title="Xác nhận cập nhật lịch chốt & ngày thanh toán"
                description="Snapshot các kỳ lương chưa qua ngày chốt sẽ tự động áp dụng lịch mới dưới đây:"
                details={[
                    {
                        label: "Chốt Hoa hồng",
                        value: `${formatDayOptionLabel(draft.commissionCutoffDay)} (${draft.commissionCutoffMonthOffset === 1 ? "Tháng sau T+1" : "Trong tháng T"}) → VD: ${formatIsoDateVi(dates.commissionCutoffDate)}`,
                    },
                    {
                        label: "Trả Hoa hồng",
                        value: `${formatDayOptionLabel(draft.commissionPayoutDay)} (${draft.commissionPayoutMonthOffset === 1 ? "Tháng sau T+1" : "Trong tháng T"}) → VD: ${formatIsoDateVi(dates.commissionPayoutDate)}`,
                    },
                    {
                        label: "Chốt Thâm niên",
                        value: `${formatDayOptionLabel(draft.seniorityCutoffDay)} (${draft.seniorityCutoffMonthOffset === 1 ? "Tháng sau T+1" : "Trong tháng T"}) → VD: ${formatIsoDateVi(dates.seniorityCutoffDate)}`,
                    },
                    {
                        label: "Trả Thâm niên",
                        value: `${formatDayOptionLabel(draft.seniorityPayoutDay)} (${draft.seniorityPayoutMonthOffset === 1 ? "Tháng sau T+1" : "Trong tháng T"}) → VD: ${formatIsoDateVi(dates.seniorityPayoutDate)}`,
                    },
                    {
                        label: "Cách đếm thâm niên",
                        value:
                            draft.seniorityCountingMode === "EXACT_DAY"
                                ? "Đủ ngày tròn tháng"
                                : "Theo tháng dương lịch",
                    },
                ]}
                warningText={
                    hasChronologyWarning
                        ? "Ngày thanh toán đang sớm hơn ngày chốt của một trong hai khung. Hãy kiểm tra kỹ trước khi lưu."
                        : undefined
                }
                confirmLabel="Xác nhận lưu lịch"
                confirmColor="primary"
                submitting={submitting}
                onClose={() => setConfirmOpen(false)}
                onConfirm={async () => {
                    await onSavePolicy(draft);
                    setConfirmOpen(false);
                }}
            />
        </>
    );
}