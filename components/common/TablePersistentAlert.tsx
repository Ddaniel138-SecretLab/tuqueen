"use client";

import { Alert, AlertTitle, Box, IconButton, List, ListItem, ListItemText } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { PersistentTableAlertData } from "@/app/hooks/feedback/usePersistentTableAlert";

interface TablePersistentAlertProps {
  alert: PersistentTableAlertData | null;
  onDismiss: () => void;
}

export function TablePersistentAlert({ alert, onDismiss }: TablePersistentAlertProps) {
  if (!alert) return null;

  return (
    <Alert
      severity={alert.severity}
      sx={{ mb: 2 }}
      action={
        <IconButton size="small" color="inherit" onClick={onDismiss} aria-label="Đóng thông báo">
          <CloseIcon fontSize="small" />
        </IconButton>
      }
    >
      <AlertTitle>
        {alert.title} ({alert.timestamp})
      </AlertTitle>
      <Box>{alert.summary}</Box>
      {alert.details && alert.details.length > 0 && (
        <List dense disablePadding sx={{ mt: 0.5 }}>
          {alert.details.map((line: string, index: number) => (
            <ListItem key={index} disableGutters sx={{ py: 0 }}>
              <ListItemText
                primary={`• ${line}`}
                slotProps={{ primary: { variant: "body2" } }}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Alert>
  );
}