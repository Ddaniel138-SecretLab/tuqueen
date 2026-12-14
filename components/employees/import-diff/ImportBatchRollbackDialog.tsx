/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import { EmployeeImportBatchRecord } from "@/types/hr";

interface ImportBatchRollbackDialogProps {
  open: boolean;
  submitting: boolean;
  fetchBatches: () => Promise<EmployeeImportBatchRecord[]>;
  onRollbackBatch: (batchId: string) => Promise<void>;
  onClose: () => void;
}

export function ImportBatchRollbackDialog({
  open,
  submitting,
  fetchBatches,
  onRollbackBatch,
  onClose,
}: ImportBatchRollbackDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [batches, setBatches] = useState<EmployeeImportBatchRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [confirmBatch, setConfirmBatch] = useState<EmployeeImportBatchRecord | null>(null);

  const loadBatches = async () => {
    setLoading(true);
    try {
      const list = await fetchBatches();
      setBatches(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setConfirmBatch(null);
      void loadBatches();
    }
  }, [open]);

  const handleConfirm = async () => {
    if (!confirmBatch) return;
    await onRollbackBatch(confirmBatch.id);
    setConfirmBatch(null);
    await loadBatches();
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="sm"
        fullWidth
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Bản sao lưu các đợt Import Excel
        </DialogTitle>

        <DialogContent dividers sx={{ bgcolor: "#f8fafc" }}>
          <Alert severity="warning" sx={{ mb: 2, borderRadius: 2.5 }}>
            Mỗi lần import Excel đều lưu sẵn bản chụp trước khi ghi. Khôi phục một đợt sẽ đưa toàn
            bộ nhân viên bị sửa trong đợt đó về trạng thái cũ và xóa các nhân viên thêm nhầm.
          </Alert>

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}>
              <CircularProgress />
            </Box>
          ) : batches.length === 0 ? (
            <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
              Chưa có bản sao lưu đợt import nào.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {batches.map((b) => (
                <Paper
                  key={b.id}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: 2.5, bgcolor: "background.paper" }}
                >
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1.25}
                    sx={{
                      justifyContent: "space-between",
                      alignItems: { xs: "stretch", sm: "center" },
                    }}
                  >
                    <Stack spacing={0.5}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {b.fileName || `Đợt import #${b.id.slice(0, 8)}`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(b.createdAt).toLocaleString("vi-VN")}
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", pt: 0.25 }}>
                        <Chip
                          size="small"
                          color="success"
                          variant="outlined"
                          label={`+${b.insertedCount} thêm mới`}
                        />
                        <Chip
                          size="small"
                          color="warning"
                          variant="outlined"
                          label={`${b.updatedCount} cập nhật`}
                        />
                      </Stack>
                    </Stack>

                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      startIcon={<RestoreRoundedIcon />}
                      disabled={submitting}
                      onClick={() => setConfirmBatch(b)}
                      sx={{ width: { xs: "100%", sm: "auto" }, flexShrink: 0 }}
                    >
                      Khôi phục đợt này
                    </Button>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={onClose}>Đóng</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(confirmBatch)} onClose={() => setConfirmBatch(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Xác nhận hoàn tác toàn bộ đợt Import</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            Bạn có chắc muốn hoàn tác đợt import{" "}
            <strong>{confirmBatch?.fileName || confirmBatch?.id.slice(0, 8)}</strong> (khôi phục{" "}
            <strong>{confirmBatch?.updatedCount ?? 0}</strong> hồ sơ cũ và gỡ{" "}
            <strong>{confirmBatch?.insertedCount ?? 0}</strong> hồ sơ thêm mới)?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmBatch(null)} disabled={submitting}>
            Hủy
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={submitting}
            onClick={() => void handleConfirm()}
          >
            {submitting ? "Đang hoàn tác..." : "Xác nhận hoàn tác"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}