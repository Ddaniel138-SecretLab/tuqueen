"use client";

import { useCallback, useState } from "react";
import {
    buildApiResponseError,
    resolveUserErrorMessage,
    UserFacingError,
} from "@/app/helpers/api-error";
import { DEFAULT_PAYROLL_POLICY } from "@/app/helpers/payroll-rules";
import {
    CommissionRule,
    CommissionRuleUpsertPayload,
    PayrollPolicySettings,
    PayrollRulesOverviewResponse,
    SeniorityTier,
    SeniorityTierUpsertPayload,
} from "@/types/hr";

export function usePayrollRules() {
    const [commissionRules, setCommissionRules] = useState<CommissionRule[]>([]);
    const [seniorityTiers, setSeniorityTiers] = useState<SeniorityTier[]>([]);
    const [policy, setPolicy] = useState<PayrollPolicySettings>(DEFAULT_PAYROLL_POLICY);
    const [importedPositions, setImportedPositions] = useState<string[]>([]);
    const [unconfiguredPositions, setUnconfiguredPositions] = useState<string[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);

    const fetchPayrollRules = useCallback(async () => {
        setLoading(true);
        const endpoint = "/api/payroll-rules";
        try {
            const res = await fetch(endpoint);
            if (!res.ok) {
                throw await buildApiResponseError(res, endpoint, "Không thể tải cấu hình tính lương.");
            }
            const data = (await res.json()) as PayrollRulesOverviewResponse;
            setCommissionRules(data.commissionRules);
            setSeniorityTiers(data.seniorityTiers);
            setPolicy(data.policy);
            setImportedPositions(data.importedPositions);
            setUnconfiguredPositions(data.unconfiguredPositions);
            return data;
        } catch (err) {
            console.error("Failed:", err);
            throw new UserFacingError(
                resolveUserErrorMessage(err, "Lỗi kết nối khi tải khung hoa hồng & thâm niên.")
            );
        } finally {
            setLoading(false);
        }
    }, []);

    const saveCommissionRule = useCallback(
        async (payload: CommissionRuleUpsertPayload, id?: string) => {
            setSubmitting(true);
            try {
                const endpoint = id ? `/api/payroll-rules/${id}` : "/api/payroll-rules";
                const res = await fetch(endpoint, {
                    method: id ? "PUT" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ target: "commission", payload }),
                });
                if (!res.ok) {
                    throw await buildApiResponseError(res, endpoint, "Lưu khung hoa hồng thất bại.");
                }
                await fetchPayrollRules();
            } catch (err) {
                console.error("Failed:", err);
                throw new UserFacingError(
                    resolveUserErrorMessage(err, "Lỗi khi lưu khung hoa hồng.")
                );
            } finally {
                setSubmitting(false);
            }
        },
        [fetchPayrollRules]
    );

    const deleteCommissionRule = useCallback(
        async (id: string) => {
            setSubmitting(true);
            try {
                const endpoint = `/api/payroll-rules/${id}?target=commission`;
                const res = await fetch(endpoint, { method: "DELETE" });
                if (!res.ok) {
                    throw await buildApiResponseError(res, endpoint, "Xóa khung hoa hồng thất bại.");
                }
                await fetchPayrollRules();
            } catch (err) {
                console.error("Failed:", err);
                throw new UserFacingError(
                    resolveUserErrorMessage(err, "Lỗi khi xóa khung hoa hồng.")
                );
            } finally {
                setSubmitting(false);
            }
        },
        [fetchPayrollRules]
    );

    const saveSeniorityTier = useCallback(
        async (payload: SeniorityTierUpsertPayload, id?: string) => {
            setSubmitting(true);
            try {
                const endpoint = id ? `/api/payroll-rules/${id}` : "/api/payroll-rules";
                const res = await fetch(endpoint, {
                    method: id ? "PUT" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ target: "seniority", payload }),
                });
                if (!res.ok) {
                    throw await buildApiResponseError(res, endpoint, "Lưu bậc thâm niên thất bại.");
                }
                await fetchPayrollRules();
            } catch (err) {
                console.error("Failed:", err);
                throw new UserFacingError(
                    resolveUserErrorMessage(err, "Lỗi khi lưu bậc thâm niên.")
                );
            } finally {
                setSubmitting(false);
            }
        },
        [fetchPayrollRules]
    );

    const deleteSeniorityTier = useCallback(
        async (id: string) => {
            setSubmitting(true);
            try {
                const endpoint = `/api/payroll-rules/${id}?target=seniority`;
                const res = await fetch(endpoint, { method: "DELETE" });
                if (!res.ok) {
                    throw await buildApiResponseError(res, endpoint, "Xóa bậc thâm niên thất bại.");
                }
                await fetchPayrollRules();
            } catch (err) {
                console.error("Failed:", err);
                throw new UserFacingError(
                    resolveUserErrorMessage(err, "Lỗi khi xóa bậc thâm niên.")
                );
            } finally {
                setSubmitting(false);
            }
        },
        [fetchPayrollRules]
    );

    const updatePolicySettings = useCallback(
        async (nextPolicy: PayrollPolicySettings) => {
            setSubmitting(true);
            try {
                const endpoint = "/api/payroll-rules";
                const res = await fetch(endpoint, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(nextPolicy),
                });
                if (!res.ok) {
                    throw await buildApiResponseError(res, endpoint, "Cập nhật chính sách thâm niên thất bại.");
                }
                await fetchPayrollRules();
            } catch (err) {
                console.error("Failed:", err);
                throw new UserFacingError(
                    resolveUserErrorMessage(err, "Lỗi khi cập nhật chính sách thâm niên.")
                );
            } finally {
                setSubmitting(false);
            }
        },
        [fetchPayrollRules]
    );

    return {
        commissionRules,
        seniorityTiers,
        policy,
        importedPositions,
        unconfiguredPositions,
        loading,
        submitting,
        fetchPayrollRules,
        saveCommissionRule,
        deleteCommissionRule,
        saveSeniorityTier,
        deleteSeniorityTier,
        updatePolicySettings,
    };
}