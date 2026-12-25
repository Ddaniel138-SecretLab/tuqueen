"use client";

import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { EmployeeAuditLog } from "@/types/hr";
import {
  ACTION_VISUAL_MAP,
  formatHistoryFieldVal,
  KEY_VN_MAP,
} from "./history-constants";

interface EmployeeHistoryLogCardProps {
  log: EmployeeAuditLog;
  submitting: boolean;
  onRequestRestore: (log: EmployeeAuditLog) => void;
}

export function EmployeeHistoryLogCard({
  log,
  submitting,
  onRequestRestore,
}: EmployeeHistoryLogCardProps) {
  const visual = ACTION_VISUAL_MAP[log.action] || {
    label: log.action,
    chipColor: "default" as const,
    accentHex: "#64748b",
    tintBg: "rgba(100, 116, 139, 0.04)",
  };

  const displayKeys = log.changedFields.filter(
    (k) => k !== "*CREATED*" && k !== "*DELETED*" && KEY_VN_MAP[k]
  );

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.75, sm: 2.25 },
        borderRadius: 3,
        borderLeft: "4px solid",
        borderLeftColor: visual.accentHex,
        bgcolor: visual.tintBg,
        transition: "box-shadow 0.15s ease",
        "&:hover": {
          boxShadow: "0 4px 14px rgba(15, 23, 42, 0.06)",
        },
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.25}
        sx={{
          mb: log.reason || displayKeys.length > 0 ? 1.25 : 0,
          alignItems: { xs: "stretch", sm: "center" },
          justifyContent: "space-between",
        }}
      >
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
            <Chip
              label={visual.label}
              color={visual.chipColor}
              size="small"
              sx={{ fontWeight: 600 }}
            />
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "text.primary" }}>
              {log.employeeCode} — {log.fullName}
            </Typography>
          </Stack>

          <Typography variant="caption" color="text.secondary">
            Thời điểm: <strong>{new Date(log.createdAt).toLocaleString("vi-VN")}</strong>
          </Typography>
        </Stack>

        {log.beforeData && (
          <Button
            size="small"
            variant="contained"
            color="inherit"
            disableElevation
            startIcon={<RestoreRoundedIcon />}
            disabled={submitting}
            onClick={() => onRequestRestore(log)}
            sx={{
              bgcolor: "background.paper",
              border: "1px solid",
              borderColor: "divider",
              color: "text.primary",
              fontWeight: 600,
              width: { xs: "100%", sm: "auto" },
              "&:hover": {
                bgcolor: "primary.main",
                color: "primary.contrastText",
                borderColor: "primary.main",
              },
            }}
          >
            Hoàn tác về trước thay đổi này
          </Button>
        )}
      </Stack>

      {log.reason && (
        <Typography 
          variant="caption"
          color="text.secondary"
          sx={{
            display: "block",
            mb: displayKeys.length > 0 ? 1.25 : 0,
            fontStyle: "-moz-initial",

          }}
        >
          
        </Typography>
      )}

      {log.reason && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: "block",
            mb: displayKeys.length > 0 ? 1.25 : 0,
            fontStyle: "italic",
          }}
        >
          Ghi chú: {log.reason}
        </Typography>
      )}

      {displayKeys.length > 0 && (
        <Box
          sx={{
            p: { xs: 1.25, sm: 1.5 },
            borderRadius: 2,
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack spacing={0.75}>
            {displayKeys.map((key) => (
              <Box
                key={key}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: { xs: "flex-start", sm: "center" },
                  gap: { xs: 0.25, sm: 1 },
                  fontSize: "0.78rem",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 700, color: "text.secondary", minWidth: { sm: 130 } }}
                >
                  {KEY_VN_MAP[key]}:
                </Typography>

                <Stack
                  direction="row"
                  spacing={0.75}
                  sx={{ alignItems: "center", flexWrap: "wrap" }}
                >
                  <Box
                    component="span"
                    sx={{
                      px: 0.75,
                      py: 0.15,
                      borderRadius: 1,
                      bgcolor: "rgba(211, 47, 47, 0.08)",
                      color: "error.dark",
                      textDecoration: "line-through",
                      fontSize: "0.75rem",
                    }}
                  >
                    {formatHistoryFieldVal(key, log.beforeData)}
                  </Box>

                  <ArrowForwardRoundedIcon sx={{ fontSize: 14, color: "text.disabled" }} />

                  <Box
                    component="span"
                    sx={{
                      px: 0.75,
                      py: 0.15,
                      borderRadius: 1,
                      bgcolor: "rgba(46, 125, 50, 0.1)",
                      color: "success.dark",
                      fontWeight: 700,
                      fontSize: "0.75rem",
                    }}
                  >
                    {formatHistoryFieldVal(key, log.afterData)}
                  </Box>
                </Stack>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Paper>
  );
}