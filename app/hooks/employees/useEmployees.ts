"use client";

import { useCallback, useRef, useState } from "react";
import {
  buildApiResponseError,
  resolveUserErrorMessage,
  UserFacingError,
} from "@/app/helpers/api-error";
import {
  Employee,
  EmployeeAuditLog,
  EmployeeFilterOptions,
  EmployeeHistoryQuery,
  EmployeeHistoryResponse,
  EmployeeImportBatchRecord,
  EmployeeListQuery,
  EmployeeListResponse,
  EmployeeUpsertPayload,
  PaginationMeta,
} from "@/types/hr";

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 15,
  totalItems: 0,
  totalPages: 1,
};

const EMPTY_FILTER_OPTIONS: EmployeeFilterOptions = {
  branches: [],
  departments: [],
  standardPositions: [],
  unconfiguredPositions: [],
};

export function useEmployees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(DEFAULT_PAGINATION);
  const [filterOptions, setFilterOptions] = useState<EmployeeFilterOptions>(EMPTY_FILTER_OPTIONS);
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const lastQueryRef = useRef<EmployeeListQuery>({ page: 1, limit: 15, status: "active" });

  const fetchEmployees = useCallback(async (query?: EmployeeListQuery) => {
    const activeQuery = query ?? lastQueryRef.current;
    lastQueryRef.current = activeQuery;
    setLoading(true);

    try {
      const params = new URLSearchParams();
      if (activeQuery.page) params.set("page", String(activeQuery.page));
      if (activeQuery.limit) params.set("limit", String(activeQuery.limit));
      if (activeQuery.status) params.set("status", activeQuery.status);
      if (activeQuery.branch && activeQuery.branch !== "all") {
        params.set("branch", activeQuery.branch);
      }
      if (activeQuery.department && activeQuery.department !== "all") {
        params.set("department", activeQuery.department);
      }
      if (activeQuery.search?.trim()) {
        params.set("search", activeQuery.search.trim());
      }

      const endpoint = `/api/employees?${params.toString()}`;
      const res = await fetch(endpoint);
      if (!res.ok) {
        throw await buildApiResponseError(res, endpoint, "Không thể tải danh sách nhân viên.");
      }

      const data = (await res.json()) as EmployeeListResponse;
      setEmployees(data.employees || []);
      setPagination(data.pagination || DEFAULT_PAGINATION);
      setFilterOptions(data.filterOptions || EMPTY_FILTER_OPTIONS);
      return data;
    } catch (err) {
      console.error("Request failed:", err);
      throw new UserFacingError(
        resolveUserErrorMessage(err, "Không thể kết nối máy chủ để tải danh sách nhân viên.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAllEmployeesForDiff = useCallback(async (): Promise<Employee[]> => {
    const endpoint = "/api/employees?all=true";
    try {
      const res = await fetch(endpoint);
      if (!res.ok) {
        throw await buildApiResponseError(
          res,
          endpoint,
          "Không thể tải dữ liệu nhân viên hiện có để đối soát."
        );
      }
      const data = (await res.json()) as { employees?: Employee[] };
      return data.employees || [];
    } catch (err) {
      console.error("Request failed:", err);
      throw new UserFacingError(
        resolveUserErrorMessage(err, "Lỗi kết nối khi tải dữ liệu đối soát nhân viên.")
      );
    }
  }, []);

  const createOrUpdateEmployee = useCallback(
    async (payload: EmployeeUpsertPayload, id?: string) => {
      setSubmitting(true);
      try {
        const endpoint = id ? `/api/employees/${id}` : "/api/employees";
        const method = id ? "PUT" : "POST";
        const res = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw await buildApiResponseError(res, endpoint, "Lưu thông tin nhân viên thất bại.");
        }
        await fetchEmployees();
      } catch (err) {
        console.error("Request failed:", err);
        throw new UserFacingError(
          resolveUserErrorMessage(err, "Lỗi kết nối khi lưu thông tin nhân viên.")
        );
      } finally {
        setSubmitting(false);
      }
    },
    [fetchEmployees]
  );

  const batchImportEmployees = useCallback(
    async (payloads: EmployeeUpsertPayload[]) => {
      setSubmitting(true);
      try {
        const endpoint = "/api/employees/batch";
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employees: payloads }),
        });
        if (!res.ok) {
          throw await buildApiResponseError(res, endpoint, "Import danh sách nhân viên thất bại.");
        }
        const summary = (await res.json()) as { insertedCount: number; updatedCount: number };
        await fetchEmployees({ ...lastQueryRef.current, page: 1 });
        return summary;
      } catch (err) {
        console.error("Request failed:", err);
        throw new UserFacingError(
          resolveUserErrorMessage(err, "Lỗi kết nối khi import danh sách nhân viên.")
        );
      } finally {
        setSubmitting(false);
      }
    },
    [fetchEmployees]
  );

  const softDeleteEmployee = useCallback(
  async (id: string, payload?: { leaveDate?: string; leaveReason?: string }) => {
    setSubmitting(true);
    try {
      const endpoint = `/api/employees/${id}`;
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
      if (!res.ok) {
        throw await buildApiResponseError(res, endpoint, "Thao tác cập nhật nghỉ việc thất bại.");
      }
      await fetchEmployees();
    } catch (err) {
      console.error("Request failed:", err);
      throw new UserFacingError(
        resolveUserErrorMessage(err, "Lỗi kết nối khi cập nhật trạng thái nghỉ việc.")
      );
    } finally {
      setSubmitting(false);
    }
  },
  [fetchEmployees]
);

const fetchEmployeeHistory = useCallback(
  async (
    employeeId: string,
    query?: EmployeeHistoryQuery
  ): Promise<EmployeeHistoryResponse> => {
    const params = new URLSearchParams();
    if (query?.search?.trim()) params.set("search", query.search.trim());
    if (query?.date) params.set("date", query.date);
    if (query?.timeFrom) params.set("timeFrom", query.timeFrom);
    if (query?.timeTo) params.set("timeTo", query.timeTo);
    if (query?.action && query.action !== "all") params.set("action", query.action);
    params.set("page", String(query?.page ?? 1));
    params.set("limit", String(query?.limit ?? 20));

    const endpoint = `/api/employees/${employeeId}/history?${params.toString()}`;
    try {
      const res = await fetch(endpoint);
      if (!res.ok) {
        throw await buildApiResponseError(res, endpoint, "Không thể tải lịch sử sao lưu.");
      }
      const data = (await res.json()) as EmployeeHistoryResponse;
      return {
        logs: data.logs || [],
        pagination: data.pagination || { page: 1, limit: 20, totalItems: 0, totalPages: 1 },
      };
    } catch (err) {
      console.error("Request failed:", err);
      throw new UserFacingError(
        resolveUserErrorMessage(err, "Lỗi kết nối khi tải lịch sử thay đổi.")
      );
    }
  },
  []
);

const restoreEmployeeSnapshot = useCallback(
  async (
    employeeId: string,
    auditLogId: string,
    targetState: "before" | "after" = "before"
  ) => {
    setSubmitting(true);
    try {
      const endpoint = `/api/employees/${employeeId}/restore`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditLogId, targetState }),
      });
      if (!res.ok) {
        throw await buildApiResponseError(res, endpoint, "Khôi phục dữ liệu thất bại.");
      }
      await fetchEmployees();
    } catch (err) {
      console.error("[useEmployees.restoreEmployeeSnapshot] Request failed:", err);
      throw new UserFacingError(
        resolveUserErrorMessage(err, "Lỗi kết nối khi khôi phục bản sao lưu.")
      );
    } finally {
      setSubmitting(false);
    }
  },
  [fetchEmployees]
);

const fetchImportBatches = useCallback(async (): Promise<EmployeeImportBatchRecord[]> => {
  const endpoint = "/api/employees/batches";
  try {
    const res = await fetch(endpoint);
    if (!res.ok) {
      throw await buildApiResponseError(res, endpoint, "Không thể tải danh sách đợt import.");
    }
    const data = (await res.json()) as { batches?: EmployeeImportBatchRecord[] };
    return data.batches || [];
  } catch (err) {
    console.error("Request failed:", err);
    throw new UserFacingError(
      resolveUserErrorMessage(err, "Lỗi kết nối khi tải lịch sử đợt import.")
    );
  }
}, []);

const rollbackImportBatch = useCallback(
  async (batchId: string) => {
    setSubmitting(true);
    try {
      const endpoint = "/api/employees/batches";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId }),
      });
      if (!res.ok) {
        throw await buildApiResponseError(res, endpoint, "Hoàn tác đợt import thất bại.");
      }
      await fetchEmployees();
    } catch (err) {
      console.error("Request failed:", err);
      throw new UserFacingError(
        resolveUserErrorMessage(err, "Lỗi kết nối khi hoàn tác đợt import.")
      );
    } finally {
      setSubmitting(false);
    }
  },
  [fetchEmployees]
);

  return {
    employees,
    pagination,
    filterOptions,
    loading,
    submitting,
    fetchEmployees,
    fetchAllEmployeesForDiff,
    createOrUpdateEmployee,
    batchImportEmployees,
    softDeleteEmployee,
    fetchEmployeeHistory,
    restoreEmployeeSnapshot,
    fetchImportBatches,
    rollbackImportBatch,
  };
}