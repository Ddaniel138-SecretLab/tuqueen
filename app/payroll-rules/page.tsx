/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Container,
    Snackbar,
    Stack,
    Tab,
    Tabs,
    Typography,
} from "@mui/material";
import QrCode2RoundedIcon from "@mui/icons-material/QrCode2Rounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import { SEGMENTED_TABS_SX } from "@/components/common/payrollUiStyles";
import { DEFAULT_PAYROLL_POLICY, getCurrentYearMonth } from "@/app/helpers/payroll-rules";
import {
    CommissionRuleUpsertPayload,
    PayrollHistoryResponse,
    PayrollPolicySettings,
    PayrollRulesOverviewResponse,
    SeniorityTierUpsertPayload,
} from "@/types/hr";
import { SeniorityPolicyCard } from "@/components/payroll-rules/SeniorityPolicyCard";
import { CommissionRulesSection } from "@/components/payroll-rules/CommissionRulesSection";
import { SeniorityTiersSection } from "@/components/payroll-rules/SeniorityTiersSection";
import { PayrollAuditLogList } from "@/components/payroll-history/PayrollAuditLogList";

export default function PayrollRulesPage() {
    const [activeTab, setActiveTab] = useState<number>(0);
    const [selectedMonth, setSelectedMonth] = useState<string>("");

    const [overview, setOverview] = useState<PayrollRulesOverviewResponse | null>(null);
    const [history, setHistory] = useState<PayrollHistoryResponse | null>(null);

    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    const fetchAll = useCallback(
        async (targetMonth: string) => {
            try {
                setErrorMsg(null);
                const [ovRes, histRes] = await Promise.all([
                    fetch("/api/payroll-rules", { cache: "no-store" }),
                    fetch(`/api/payroll-history?month=${encodeURIComponent(targetMonth)}`, {
                        cache: "no-store",
                    }),
                ]);

                const ovJson = await ovRes.json();
                const histJson = await histRes.json();

                if (!ovRes.ok) throw new Error(ovJson.error || "Lỗi tải cấu hình quy tắc.");
                if (!histRes.ok) throw new Error(histJson.error || "Lỗi tải dữ liệu bảng kê.");

                setOverview(ovJson as PayrollRulesOverviewResponse);
                setHistory(histJson as PayrollHistoryResponse);
            } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : "Đã xảy ra lỗi tải dữ liệu.");
            } finally {
                setLoading(false);
            }
        },
        []
    );

    useEffect(() => {
        if (!selectedMonth) {
            setSelectedMonth(getCurrentYearMonth());
            return;
        }
        void fetchAll(selectedMonth);
    }, [fetchAll, selectedMonth]);

    useEffect(() => {
        void fetchAll(selectedMonth);
    }, [fetchAll, selectedMonth]);

    const runMutation = async (fn: () => Promise<void>, successMessage: string) => {
        if (submitting) return;
        try {
            setSubmitting(true);
            setErrorMsg(null);
            await fn();
            await fetchAll(selectedMonth);
            setToastMsg(successMessage);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : "Thao tác thất bại.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleSavePolicy = async (nextPolicy: PayrollPolicySettings) => {
        await runMutation(async () => {
            const res = await fetch("/api/payroll-rules", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(nextPolicy),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Không thể lưu cấu hình lịch.");
        }, "Đã cập nhật lịch chốt snapshot & ngày thanh toán.");
    };

    const handleUpsertCommission = async (
        id: string | null,
        payload: CommissionRuleUpsertPayload
    ) => {
        await runMutation(async () => {
            const res = await fetch("/api/payroll-rules", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "UPSERT_COMMISSION_RULE", id, data: payload }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Không thể lưu quy tắc hoa hồng.");
        }, id ? "Đã cập nhật quy tắc hoa hồng." : "Đã thêm quy tắc hoa hồng mới.");
    };

    const handleDeleteCommission = async (id: string) => {
        await runMutation(async () => {
            const res = await fetch(
                `/api/payroll-rules?entityType=COMMISSION_RULE&id=${encodeURIComponent(id)}`,
                { method: "DELETE" }
            );
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Không thể xóa quy tắc hoa hồng.");
        }, "Đã xóa quy tắc hoa hồng.");
    };

    const handleUpsertTier = async (id: string | null, payload: SeniorityTierUpsertPayload) => {
        await runMutation(async () => {
            const res = await fetch("/api/payroll-rules", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "UPSERT_SENIORITY_TIER", id, data: payload }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Không thể lưu bậc thâm niên.");
        }, id ? "Đã cập nhật bậc thâm niên." : "Đã thêm bậc thâm niên mới.");
    };

    const handleDeleteTier = async (id: string) => {
        await runMutation(async () => {
            const res = await fetch(
                `/api/payroll-rules?entityType=SENIORITY_TIER&id=${encodeURIComponent(id)}`,
                { method: "DELETE" }
            );
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Không thể xóa bậc thâm niên.");
        }, "Đã xóa bậc thâm niên.");
    };

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 } }}>
            <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ mb: 2.5, justifyContent: "space-between", alignItems: { sm: "center" } }}
            >
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>
                        Khung Hoa Hồng &amp; Thưởng Thâm Niên
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Thiết lập lịch chốt snapshot độc lập, quy tắc hoa hồng theo chức vụ và các bậc thưởng thâm niên
                    </Typography>
                </Box>
                <Button
                    component={Link}
                    href="/payroll"
                    variant="outlined"
                    size="small"
                    startIcon={<QrCode2RoundedIcon />}
                    sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}
                >
                    Tính lương &amp; VietQR
                </Button>
            </Stack>

            {errorMsg && (
                <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
                    {errorMsg}
                </Alert>
            )}

            <Box sx={{ mb: 2.5 }}>
                <Tabs
                    value={activeTab}
                    onChange={(_, val: number) => setActiveTab(val)}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={SEGMENTED_TABS_SX}
                >
                    <Tab
                        icon={<TuneRoundedIcon fontSize="small" />}
                        iconPosition="start"
                        label="1. Khung chính sách & Lịch chốt"
                    />
                    <Tab
                        icon={<HistoryRoundedIcon fontSize="small" />}
                        iconPosition="start"
                        label="2. Nhật ký thay đổi"
                    />
                </Tabs>
            </Box>

            {loading || !selectedMonth ? (
                <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
                    <CircularProgress />
                </Box>
            ) : (
                <>
                    {activeTab === 0 && overview && (
                        <Stack spacing={2.5}>
                            <SeniorityPolicyCard
                                key={overview.policy.updatedAt ?? "policy-card"}
                                policy={overview.policy ?? DEFAULT_PAYROLL_POLICY}
                                previewMonth={selectedMonth}
                                submitting={submitting}
                                onSavePolicy={handleSavePolicy}
                            />

                            <CommissionRulesSection
                                rules={overview.commissionRules}
                                importedPositions={overview.importedPositions}
                                unconfiguredPositions={overview.unconfiguredPositions}
                                submitting={submitting}
                                onUpsertRule={handleUpsertCommission}
                                onDeleteRule={handleDeleteCommission}
                            />

                            <SeniorityTiersSection
                                tiers={overview.seniorityTiers}
                                submitting={submitting}
                                onUpsertTier={handleUpsertTier}
                                onDeleteTier={handleDeleteTier}
                            />
                        </Stack>
                    )}

                    {activeTab === 1 && history && <PayrollAuditLogList logs={history.auditLogs} />}
                </>
            )}

            <Snackbar
                open={Boolean(toastMsg)}
                autoHideDuration={3500}
                onClose={() => setToastMsg(null)}
                message={toastMsg}
            />
        </Container>
    );
}