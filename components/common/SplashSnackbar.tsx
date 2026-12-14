"use client";

import { SplashAlertState } from "@/app/hooks/feedback/useSplashAlert";
import { Alert, Snackbar } from "@mui/material";

interface SplashSnackbarProps {
  alert: SplashAlertState;
  onClose: () => void;
}

export function SplashSnackbar({ alert, onClose }: SplashSnackbarProps) {
  return (
    <Snackbar
      open={alert.open}
      autoHideDuration={alert.autoHideDuration}
      onClose={onClose}
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
    >
      <Alert onClose={onClose} severity={alert.severity} variant="filled" sx={{ width: "100%" }}>
        {alert.message}
      </Alert>
    </Snackbar>
  );
}