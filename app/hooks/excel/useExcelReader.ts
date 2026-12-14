"use client";

import { useCallback, useState } from "react";
import * as XLSX from "xlsx";
import { resolveUserErrorMessage, UserFacingError } from "@/app/helpers/api-error";
import { normalizeHeaderKey } from "@/app/helpers/excel-normalizer";

export interface ReadWorkbookOptions {
  preferredSheetName?: string;
  requiredHeaderHints?: string[];
}

export function useExcelReader() {
  const [isReading, setIsReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);

  const readWorkbookRows = useCallback(
    async (
      file: File,
      options: ReadWorkbookOptions = {}
    ): Promise<Record<string, unknown>[]> => {
      setIsReading(true);
      setReadError(null);

      try {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array", cellDates: false });

        if (!workbook.SheetNames.length) {
          throw new UserFacingError("File Excel không có trang tính (sheet) hợp lệ.");
        }

        const targetSheetName = resolveTargetSheet(workbook, options);
        const sheet = workbook.Sheets[targetSheetName];

        // raw: false preserves leading zeros in bank accounts and original date strings
        return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          raw: false,
          defval: "",
        });
      } catch (err) {
        console.error("Failed to read Excel workbook:", err);
        const userMsg = resolveUserErrorMessage(
          err,
          "Không thể đọc file Excel. Vui lòng kiểm tra lại định dạng tệp (.xlsx, .xls, .csv)."
        );
        setReadError(userMsg);
        throw new UserFacingError(userMsg);
      } finally {
        setIsReading(false);
      }
    },
    []
  );

  return { readWorkbookRows, isReading, readError };
}

function resolveTargetSheet(
  workbook: XLSX.WorkBook,
  options: ReadWorkbookOptions
): string {
  const { preferredSheetName, requiredHeaderHints } = options;

  if (preferredSheetName && workbook.SheetNames.includes(preferredSheetName)) {
    return preferredSheetName;
  }

  // Auto-detect matching sheet by inspecting header keys when sheet is renamed
  if (requiredHeaderHints && requiredHeaderHints.length > 0) {
    for (const name of workbook.SheetNames) {
      const sheet = workbook.Sheets[name];
      const previewRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        raw: false,
        defval: "",
      });
      if (!previewRows.length) continue;

      const normalizedKeys = Object.keys(previewRows[0]).map(normalizeHeaderKey);
      const hasMatch = requiredHeaderHints.some((hint) => normalizedKeys.includes(hint));
      if (hasMatch) return name;
    }
  }

  return workbook.SheetNames[0];
}