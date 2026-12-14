"use client";

import { useCallback, useState } from "react";

export type AlertSeverity = "success" | "info" | "warning" | "error";

export interface SplashAlertState {
  open: boolean;
  message: string;
  severity: AlertSeverity;
  autoHideDuration: number;
}

export function useSplashAlert(defaultDuration = 4000) {
  const [alert, setAlert] = useState<SplashAlertState>({
    open: false,
    message: "",
    severity: "info",
    autoHideDuration: defaultDuration,
  });

  const showSplash = useCallback(
    (message: string, severity: AlertSeverity = "success", duration = defaultDuration) => {
      setAlert({ open: true, message, severity, autoHideDuration: duration });
    },
    [defaultDuration]
  );

  const closeSplash = useCallback(() => {
    setAlert((prev) => ({ ...prev, open: false }));
  }, []);

  return { alert, showSplash, closeSplash };
}