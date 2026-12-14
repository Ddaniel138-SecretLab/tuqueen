"use client";

import { useCallback } from "react";
import { toIsoDate } from "@/app/helpers/date-and-workdays";
import { EmployeeUpsertPayload } from "@/types/hr";

export function useEmployeeStatusSync() {
  const syncStatusOnFieldChange = useCallback(
    (
      current: EmployeeUpsertPayload,
      changedField: "leaveDate" | "rejoinDate" | "isResigned",
      newValue: string | boolean | null
    ): EmployeeUpsertPayload => {
      const next = { ...current, [changedField]: newValue };

      // Auto-reactivate employee when rejoinDate is set after leaveDate
      if (changedField === "rejoinDate" && typeof newValue === "string" && newValue) {
        if (!next.leaveDate || newValue > next.leaveDate) {
          next.isResigned = false;
        }
      }

      if (changedField === "leaveDate") {
        if (typeof newValue === "string" && newValue) {
          next.isResigned = !next.rejoinDate || newValue >= next.rejoinDate;
        } else {
          next.isResigned = false;
        }
      }

      if (changedField === "isResigned" && typeof newValue === "boolean") {
        if (newValue && (!next.leaveDate || (next.rejoinDate && next.leaveDate < next.rejoinDate))) {
          next.leaveDate = toIsoDate(new Date());
        }
      }

      return next;
    },
    []
  );

  return { syncStatusOnFieldChange };
}