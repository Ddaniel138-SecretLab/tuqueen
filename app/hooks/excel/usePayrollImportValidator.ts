"use client";

import { useCallback } from "react";
import { resolveUserErrorMessage, UserFacingError } from "@/app/helpers/api-error";
import {
  cleanCellString,
  normalizeHeaderKey,
  parseCurrencyNumber,
  parseWorkdaysNumber,
} from "@/app/helpers/excel-normalizer";
import { Employee } from "@/types/hr";
import { AttendanceImportRow, OfficialSalaryImportRow } from "@/types/payroll";
import { useExcelReader } from "./useExcelReader";

export interface PayrollFileCheckResult<T> {
  validRows: T[];
  unknownCodes: string[];
  resignedWithPayoutCodes: string[];
  invalidRowNumbers: number[];
}

export function usePayrollImportValidator(employees: Employee[]) {
  const { readWorkbookRows, isReading, readError } = useExcelReader();

  const validateAttendanceFile = useCallback(
    async (file: File): Promise<PayrollFileCheckResult<AttendanceImportRow>> => {
      try {
        const rawRows = await readWorkbookRows(file);
        const empMap = new Map(employees.map((e) => [e.employeeCode.toUpperCase(), e]));

        const validRows: AttendanceImportRow[] = [];
        const unknownCodes: string[] = [];
        const resignedWithPayoutCodes: string[] = [];
        const invalidRowNumbers: number[] = [];

        rawRows.forEach((raw, idx) => {
          const normalized: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(raw)) {
            normalized[normalizeHeaderKey(k)] = v;
          }

          const code = cleanCellString(
            normalized.ma || normalized.ma_nv || normalized.ma_nhan_vien
          )?.toUpperCase();
          const workdays = parseWorkdaysNumber(
            normalized.so_ngay_cong || normalized.ngay_cong || normalized.cong_thuc_te
          );

          if (!code && Number.isNaN(workdays)) return;
          if (!code || Number.isNaN(workdays) || workdays < 0) {
            invalidRowNumbers.push(idx + 2);
            return;
          }

          const emp = empMap.get(code);
          if (!emp) unknownCodes.push(code);
          else if (emp.isResigned && workdays > 0) resignedWithPayoutCodes.push(code);

          validRows.push({ employeeCode: code, actualWorkdays: workdays });
        });

        return { validRows, unknownCodes, resignedWithPayoutCodes, invalidRowNumbers };
      } catch (err) {
        console.error("Failed to validate attendance file:", err);
        throw new UserFacingError(
          resolveUserErrorMessage(err, "Lỗi xử lý dữ liệu từ file chấm công.")
        );
      }
    },
    [employees, readWorkbookRows]
  );

  const validateSalaryFile = useCallback(
    async (file: File): Promise<PayrollFileCheckResult<OfficialSalaryImportRow>> => {
      try {
        const rawRows = await readWorkbookRows(file);
        const empMap = new Map(employees.map((e) => [e.employeeCode.toUpperCase(), e]));

        const validRows: OfficialSalaryImportRow[] = [];
        const unknownCodes: string[] = [];
        const resignedWithPayoutCodes: string[] = [];
        const invalidRowNumbers: number[] = [];

        rawRows.forEach((raw, idx) => {
          const normalized: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(raw)) {
            normalized[normalizeHeaderKey(k)] = v;
          }

          const code = cleanCellString(
            normalized.ma || normalized.ma_nv || normalized.ma_nhan_vien
          )?.toUpperCase();
          const salary = parseCurrencyNumber(
            normalized.so_tien_thanh_toan || normalized.thuc_lanh || normalized.luong || normalized.so_tien
          );

          if (!code && Number.isNaN(salary)) return;
          if (!code || Number.isNaN(salary) || salary < 0) {
            invalidRowNumbers.push(idx + 2);
            return;
          }

          const emp = empMap.get(code);
          if (!emp) unknownCodes.push(code);
          else if (emp.isResigned && salary > 0) resignedWithPayoutCodes.push(code);

          validRows.push({ employeeCode: code, officialSalary: salary });
        });

        return { validRows, unknownCodes, resignedWithPayoutCodes, invalidRowNumbers };
      } catch (err) {
        console.error("Failed to validate salary file:", err);
        throw new UserFacingError(
          resolveUserErrorMessage(err, "Lỗi xử lý dữ liệu từ file bảng lương.")
        );
      }
    },
    [employees, readWorkbookRows]
  );

  return { validateAttendanceFile, validateSalaryFile, isReading, readError };
}