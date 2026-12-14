"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import {
  EmployeeImportBatchRecord,
  EmployeeImportDiffResult,
  EmployeeUpsertPayload,
} from "@/types/hr";
import { ImportDiffChangeCard } from "./import-diff/ImportDiffChangeCard";
import { ImportBatchRollbackDialog } from "./import-diff/ImportBatchRollbackDialog";

interface EmployeeImportDiffDialogProps {
  diffResult: EmployeeImportDiffResult | null;
  selectedUpdateCodes: Set<string>;
  submitting: boolean;
  payloadsToCommit?: EmployeeUpsertPayload[];
  fetchImportBatches?: () => Promise<EmployeeImportBatchRecord[]>;
  onRollbackBatch?: (batchId: string) => Promise<void>;
  onToggleUpdateCode: (employeeCode: string) => void;
  onSelectAllUpdates: (select: boolean) => void;
  onClose: () => void;
  onConfirmCommit: () => Promise<void>;
}

export function EmployeeImportDiffDialog({
  diffResult,
  selectedUpdateCodes,
  submitting,
  payloadsToCommit,
  fetchImportBatches,
  onRollbackBatch,
  onToggleUpdateCode,
  onSelectAllUpdates,
  onClose,
  onConfirmCommit,
}: EmployeeImportDiffDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [tab, setTab] = useState<"added" | "updated" | "unchanged" | "invalid">("updated");
  const [batchDialogOpen, setBatchDialogOpen] = useState<boolean>(false);

  if (!diffResult) {
    return fetchImportBatches && onRollbackBatch ? (
      <ImportBatchRollbackDialog
        open={batchDialogOpen}
        submitting={submitting}
        fetchBatches={fetchImportBatches}
        onRollbackBatch={onRollbackBatch}
        onClose={() => setBatchDialogOpen(false)}
      />
    ) : null;
  }

  const totalToSave =
    payloadsToCommit?.length ?? diffResult.added.length + selectedUpdateCodes.size;
  const allUpdatesSelected =
    diffResult.updated.length > 0 &&
    diffResult.updated.every((item) => selectedUpdateCodes.has(item.employeeCode));
  const someUpdatesSelected =
    diffResult.updated.some((item) => selectedUpdateCodes.has(item.employeeCode)) &&
    !allUpdatesSelected;

  return (
    <>
      <Dialog
        open={Boolean(diffResult)}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        fullScreen={isMobile}
        slotProps={{
          paper: {
            sx: {
              borderRadius: isMobile ? 0 : 3.5,
              overflow: "hidden",
            },
          },
        }}
      >
        <DialogTitle
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.75,
            bgcolor: "grey.50",
            borderBottom: "1px solid",
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
              Đối soát dữ liệu Excel trước khi Import
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              Hệ thống tự động lưu bản sao lưu trước khi ghi đè dữ liệu
            </Typography>
          </Box>

          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
            {fetchImportBatches && onRollbackBatch && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<HistoryRoundedIcon />}
                onClick={() => setBatchDialogOpen(true)}
                sx={{ display: { xs: "none", sm: "inline-flex" } }}
              >
                Lịch sử đợt Import
              </Button>
            )}
            <IconButton onClick={onClose} size="small" aria-label="Đóng">
              <CloseRoundedIcon />
            </IconButton>
          </Stack>
        </DialogTitle>

        <DialogContent
          dividers
          sx={{
            px: { xs: 1.75, sm: 3 },
            py: 2,
            bgcolor: "#f8fafc",
          }}
        >
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2.5 }}>
            Trước khi lưu, toàn bộ hồ sơ hiện có nằm trong file Excel sẽ được chụp sao lưu. Nếu file
            Excel gặp lỗi sau khi import, bạn có thể hoàn tác nguyên trạng ngay.
          </Alert>

          <Tabs
            value={tab}
            onChange={(_, nextVal: "added" | "updated" | "unchanged" | "invalid") => setTab(nextVal)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              mb: 2,
              bgcolor: "background.paper",
              borderRadius: 2.5,
              border: "1px solid",
              borderColor: "divider",
              px: 0.5,
            }}
          >
            <Tab
              value="added"
              label={
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  <span>Thêm mới</span>
                  <Chip size="small" color="success" label={diffResult.added.length} />
                </Stack>
              }
            />
            <Tab
              value="updated"
              label={
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  <span>Cập nhật</span>
                  <Chip size="small" color="warning" label={diffResult.updated.length} />
                </Stack>
              }
            />
            <Tab
              value="unchanged"
              label={
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  <span>Giữ nguyên</span>
                  <Chip size="small" label={diffResult.unchanged.length} />
                </Stack>
              }
            />
            <Tab
              value="invalid"
              label={
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  <span>Lỗi dòng</span>
                  <Chip size="small" color="error" label={diffResult.invalid.length} />
                </Stack>
              }
            />
          </Tabs>

          {tab === "added" && (
            <Stack spacing={1.25}>
              {diffResult.added.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                  Không có nhân viên mới nào cần thêm.
                </Typography>
              ) : (
                diffResult.added.map((item) => (
                  <ImportDiffChangeCard key={`${item.rowNumber}-${item.employeeCode}`} item={item} />
                ))
              )}
            </Stack>
          )}

          {tab === "updated" && (
            <Stack spacing={1.25}>
              {diffResult.updated.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                  Không có nhân viên nào thay đổi thông tin so với hệ thống.
                </Typography>
              ) : (
                <>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.75,
                      borderRadius: 2,
                      bgcolor: "background.paper",
                      border: "1px solid",
                      borderColor: "divider",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Checkbox
                        size="small"
                        checked={allUpdatesSelected}
                        indeterminate={someUpdatesSelected}
                        onChange={(_, checked) => onSelectAllUpdates(checked)}
                      />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        Chọn tất cả ({selectedUpdateCodes.size}/{diffResult.updated.length} được chọn)
                      </Typography>
                    </Stack>
                  </Box>

                  {diffResult.updated.map((item) => (
                    <ImportDiffChangeCard
                      key={`${item.rowNumber}-${item.employeeCode}`}
                      item={item}
                      selectable
                      checked={selectedUpdateCodes.has(item.employeeCode)}
                      onToggle={onToggleUpdateCode}
                    />
                  ))}
                </>
              )}
            </Stack>
          )}

          {tab === "unchanged" && (
            <Stack spacing={1}>
              {diffResult.unchanged.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                  Không có dòng nào giữ nguyên.
                </Typography>
              ) : (
                diffResult.unchanged.map((emp) => (
                  <Box
                    key={`${emp.rowNumber}-${emp.employeeCode}`}
                    sx={{
                      px: 2,
                      py: 1.25,
                      borderRadius: 2,
                      bgcolor: "background.paper",
                      border: "1px solid",
                      borderColor: "divider",
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {emp.employeeCode} — {emp.incoming.fullName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {emp.incoming.position} • {emp.incoming.branch || "Chưa gán chi nhánh"}
                    </Typography>
                  </Box>
                ))
              )}
            </Stack>
          )}

          {tab === "invalid" && (
            <Stack spacing={1.25}>
              {diffResult.invalid.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                  Không có dòng dữ liệu lỗi.
                </Typography>
              ) : (
                diffResult.invalid.map((inv, idx) => (
                  <Alert
                    key={`${inv.rowNumber}-${inv.rawIdentifier || "row"}-${idx}`}
                    severity="error"
                    sx={{ borderRadius: 2 }}
                  >
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      Dòng {inv.rowNumber}: {inv.rawIdentifier || "(Không rõ mã định danh)"}
                    </Typography>
                    <Typography variant="caption" component="div">
                      {inv.reasons.join(" • ")}
                    </Typography>
                  </Alert>
                ))
              )}
            </Stack>
          )}
        </DialogContent>

        <Divider />

        <DialogActions
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.5,
            bgcolor: "background.paper",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "stretch", sm: "center" },
            justifyContent: "space-between",
            gap: 1.25,
          }}
        >
          <Typography variant="caption" color="text.secondary">
            Sẽ áp dụng <strong>{totalToSave}</strong> bản ghi vào cơ sở dữ liệu
          </Typography>

          <Stack
            direction={{ xs: "column-reverse", sm: "row" }}
            spacing={1}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            {fetchImportBatches && onRollbackBatch && (
              <Button
                size="small"
                variant="text"
                startIcon={<HistoryRoundedIcon />}
                onClick={() => setBatchDialogOpen(true)}
                sx={{ display: { xs: "inline-flex", sm: "none" } }}
              >
                Lịch sử đợt Import
              </Button>
            )}
            <Button onClick={onClose} disabled={submitting} color="inherit">
              Hủy
            </Button>
            <Button
              variant="contained"
              disabled={submitting || totalToSave === 0}
              onClick={() => void onConfirmCommit()}
            >
              {submitting ? "Đang lưu..." : `Xác nhận Import (${totalToSave})`}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      {fetchImportBatches && onRollbackBatch && (
        <ImportBatchRollbackDialog
          open={batchDialogOpen}
          submitting={submitting}
          fetchBatches={fetchImportBatches}
          onRollbackBatch={onRollbackBatch}
          onClose={() => setBatchDialogOpen(false)}
        />
      )}
    </>
  );
}