"use client";

import { useCallback, useState } from "react";
import { AlertSeverity } from "./useSplashAlert";

export interface PersistentTableAlertData {
  id: string;
  severity: AlertSeverity;
  title: string;
  summary: string;
  details?: string[];
  timestamp: string;
}

export function usePersistentTableAlert() {
  const [tableAlert, setTableAlert] = useState<PersistentTableAlertData | null>(null);

  const pushTableAlert = useCallback(
    (payload: Omit<PersistentTableAlertData, "id" | "timestamp">) => {
      setTableAlert({
        ...payload,
        id: String(Date.now()),
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      });
    },
    []
  );

  const dismissTableAlert = useCallback(() => {
    setTableAlert(null);
  }, []);

  return { tableAlert, pushTableAlert, dismissTableAlert };
}