"use client";

import { Badge, Button, Tooltip } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import BackupRoundedIcon from "@mui/icons-material/BackupRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";

const backupPulse = keyframes`
  0% {
    box-shadow: 0 0 0 0 rgba(237, 108, 2, 0.45);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(237, 108, 2, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(237, 108, 2, 0);
  }
`;

interface BackupActionButtonProps {
  label: string;
  needsBackup: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function BackupActionButton({
  label,
  needsBackup,
  disabled = false,
  onClick,
}: BackupActionButtonProps) {
  return (
    <Tooltip
      title={
        needsBackup
          ? "Có thay đổi mới chưa sao lưu — bấm để tạo bản sao lưu an toàn"
          : "Dữ liệu hiện tại đã có bản sao lưu gần nhất"
      }
    >
      <span>
        <Badge
          variant="dot"
          color="warning"
          invisible={!needsBackup}
          overlap="rectangular"
        >
          <Button
            variant={needsBackup ? "contained" : "outlined"}
            color={needsBackup ? "warning" : "success"}
            size="small"
            startIcon={
              needsBackup ? <BackupRoundedIcon /> : <CheckCircleOutlineRoundedIcon />
            }
            disabled={disabled}
            onClick={onClick}
            sx={
              needsBackup
                ? { animation: `${backupPulse} 1.8s infinite` }
                : undefined
            }
          >
            {needsBackup ? label : `${label} (Đã lưu)`}
          </Button>
        </Badge>
      </span>
    </Tooltip>
  );
}
