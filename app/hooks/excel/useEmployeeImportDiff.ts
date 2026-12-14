"use client";

import { useCallback, useMemo, useState } from "react";
import { resolveUserErrorMessage, UserFacingError } from "@/app/helpers/api-error";
import { computeEmployeeImportDiff } from "@/app/helpers/employee-diff";
import { Employee, EmployeeImportDiffResult, EmployeeUpsertPayload } from "@/types/hr";
import { useExcelReader } from "./useExcelReader";

export function useEmployeeImportDiff(fetchAllEmployees: () => Promise<Employee[]>) {
  const { readWorkbookRows, isReading, readError } = useExcelReader();
  const [diffResult, setDiffResult] = useState<EmployeeImportDiffResult | null>(null);
  const [selectedUpdateCodes, setSelectedUpdateCodes] = useState<Set<string>>(new Set());

  const analyzeEmployeeFile = useCallback(
    async (file: File) => {
      try {
        const [rows, allExistingEmployees] = await Promise.all([
          readWorkbookRows(file, {
            preferredSheetName: "Danh sách nhân viên",
            requiredHeaderHints: ["ma", "ma_nhan_vien", "nhan_vien", "muc_luong"],
          }),
          fetchAllEmployees(),
        ]);

        const result = computeEmployeeImportDiff(rows, allExistingEmployees);
        setDiffResult(result);
        setSelectedUpdateCodes(new Set(result.updated.map((item) => item.employeeCode)));
        return result;
      } catch (err) {
        console.error("Failed to analyze employee Excel:", err);
        throw new UserFacingError(
          resolveUserErrorMessage(err, "Lỗi xử lý dữ liệu từ file danh sách nhân viên.")
        );
      }
    },
    [fetchAllEmployees, readWorkbookRows]
  );

  const toggleUpdateCode = useCallback((employeeCode: string) => {
    setSelectedUpdateCodes((prev) => {
      const next = new Set(prev);
      if (next.has(employeeCode)) {
        next.delete(employeeCode);
      } else {
        next.add(employeeCode);
      }
      return next;
    });
  }, []);

  const selectAllUpdates = useCallback(
    (select: boolean) => {
      if (!diffResult) return;
      setSelectedUpdateCodes(
        select ? new Set(diffResult.updated.map((item) => item.employeeCode)) : new Set()
      );
    },
    [diffResult]
  );

  const payloadsToCommit = useMemo<EmployeeUpsertPayload[]>(() => {
    if (!diffResult) return [];
    const addedPayloads = diffResult.added.map((item) => item.incoming);
    const updatedPayloads = diffResult.updated
      .filter((item) => selectedUpdateCodes.has(item.employeeCode))
      .map((item) => item.incoming);
    return [...addedPayloads, ...updatedPayloads];
  }, [diffResult, selectedUpdateCodes]);

  const resetDiff = useCallback(() => {
    setDiffResult(null);
    setSelectedUpdateCodes(new Set());
  }, []);

  return {
    analyzeEmployeeFile,
    diffResult,
    selectedUpdateCodes,
    toggleUpdateCode,
    selectAllUpdates,
    payloadsToCommit,
    resetDiff,
    isReading,
    readError,
  };
}