"use client";

import { Box, Checkbox, Chip, Paper, Stack, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { EmployeeDiffItem } from "@/types/hr";

interface ImportDiffChangeCardProps {
  item: EmployeeDiffItem;
  selectable?: boolean;
  checked?: boolean;
  onToggle?: (employeeCode: string) => void;
}

export function ImportDiffChangeCard({
  item,
  selectable = false,
  checked = false,
  onToggle,
}: ImportDiffChangeCardProps) {
  const isNew = item.changes.length === 0;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 2 },
        borderRadius: 2.5,
        borderLeft: "4px solid",
        borderLeftColor: isNew ? "success.main" : "warning.main",
        bgcolor: isNew ? "rgba(46, 125, 50, 0.03)" : "rgba(237, 108, 2, 0.03)",
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          {selectable && onToggle && (
            <Checkbox
              size="small"
              checked={checked}
              onChange={() => onToggle(item.employeeCode)}
              sx={{ p: 0.5 }}
            />
          )}
          <Chip
            size="small"
            color={isNew ? "success" : "warning"}
            label={isNew ? "Thêm mới" : "Cập nhật"}
            sx={{ fontWeight: 700 }}
          />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {item.employeeCode} — {item.incoming.fullName}
          </Typography>
        </Stack>
      </Stack>

      {item.changes.length > 0 && (
        <Box
          sx={{
            mt: 1.25,
            p: { xs: 1.25, sm: 1.5 },
            borderRadius: 2,
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack spacing={0.75}>
            {item.changes.map((c) => (
              <Box
                key={String(c.field)}
                component="div"
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: { xs: "flex-start", sm: "center" },
                  gap: { xs: 0.4, sm: 1 },
                }}
              >
                <Typography
                  component="span"
                  variant="caption"
                  sx={{ fontWeight: 700, color: "text.secondary", minWidth: { sm: 135 } }}
                >
                  {c.label}:
                </Typography>

                <Box
                  component="div"
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.75,
                    flexWrap: "wrap",
                  }}
                >
                  <Chip
                    size="small"
                    variant="outlined"
                    label={String(c.oldValue ?? "(Trống)")}
                    sx={{
                      bgcolor: "rgba(211, 47, 47, 0.06)",
                      color: "error.dark",
                      borderColor: "rgba(211, 47, 47, 0.25)",
                      textDecoration: "line-through",
                      fontSize: "0.75rem",
                    }}
                  />
                  <ArrowForwardRoundedIcon sx={{ fontSize: 14, color: "text.disabled" }} />
                  <Chip
                    size="small"
                    color="warning"
                    label={String(c.newValue ?? "(Trống)")}
                    sx={{ fontWeight: 700, fontSize: "0.75rem" }}
                  />
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Paper>
  );
}