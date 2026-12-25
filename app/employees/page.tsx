"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  FormControl,
  MenuItem,
  Pagination,
  Paper,
  Select,
  SelectChangeEvent,
  Stack,
  Typography,
} from "@mui/material";
import { resolveUserErrorMessage } from "@/app/helpers/api-error";
import { DEFAULT_PAYROLL_POLICY } from "@/app/helpers/payroll-rules";
import { useEmployees } from "@/app/hooks/employees/useEmployees";
import { useEmployeeImportDiff } from "@/app/hooks/excel/useEmployeeImportDiff";
import { usePersistentTableAlert } from "@/app/hooks/feedback/usePersistentTableAlert";
import { useSplashAlert } from "@/app/hooks/feedback/useSplashAlert";
import { SplashSnackbar } from "@/components/common/SplashSnackbar";
import { TablePersistentAlert } from "@/components/common/TablePersistentAlert";
import { EmployeeFormDialog } from "@/components/employees/EmployeeFormDialog";
import { EmployeeHistoryDialog } from "@/components/employees/EmployeeHistoryDialog";
import { EmployeeImportDiffDialog } from "@/components/employees/EmployeeImportDiffDialog";
import { EmployeeSoftDeleteDialog } from "@/components/employees/EmployeeSoftDeleteDialog";
import { EmployeeTable } from "@/components/employees/EmployeeTable";
import { EmployeeToolbar } from "@/components/employees/EmployeeToolbar";
import { Employee, EmployeeStatusFilter, EmployeeUpsertPayload, PayrollPolicySettings } from "@/types/hr";

export default function EmployeesPage() {
  const {
    employees,
    pagination,
    filterOptions,
    loading,
    submitting,
    fetchEmployees,
    fetchAllEmployeesForDiff,
    createOrUpdateEmployee,
    batchImportEmployees,
    softDeleteEmployee,
    fetchEmployeeHistory,
    restoreEmployeeSnapshot,
    fetchImportBatches,
    rollbackImportBatch,
  } = useEmployees();

  const {
    analyzeEmployeeFile,
    diffResult,
    selectedUpdateCodes,
    toggleUpdateCode,
    selectAllUpdates,
    payloadsToCommit,
    resetDiff,
    isReading,
  } = useEmployeeImportDiff(fetchAllEmployeesForDiff);

  const { alert, showSplash, closeSplash } = useSplashAlert();
  const { tableAlert, pushTableAlert, dismissTableAlert } = usePersistentTableAlert();

  const [softDeleteTarget, setSoftDeleteTarget] = useState<Employee | null>(null);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [historyEmployee, setHistoryEmployee] = useState<Employee | null>(null);

  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<EmployeeStatusFilter>("active");
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(15);

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [payrollPolicy, setPayrollPolicy] = useState<PayrollPolicySettings>(DEFAULT_PAYROLL_POLICY);

  useEffect(() => {
    let active = true;
    fetch("/api/payroll-rules", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.policy) {
          setPayrollPolicy(data.policy as PayrollPolicySettings);
        }
      })
      .catch(() => {
        // Fallback silently to DEFAULT_PAYROLL_POLICY
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    fetchEmployees({
      page,
      limit,
      search: debouncedSearch,
      branch: branchFilter,
      department: departmentFilter,
      status: statusFilter,
    })
      .then((res) => {
        if (
          res &&
          departmentFilter !== "all" &&
          departmentFilter !== "__UNASSIGNED__" &&
          !res.filterOptions.departments.includes(departmentFilter)
        ) {
          setDepartmentFilter("all");
        }
      })
      .catch((err: unknown) => {
        showSplash(resolveUserErrorMessage(err, "Không thể tải danh sách nhân viên."), "error");
      });
  }, [
    page,
    limit,
    debouncedSearch,
    branchFilter,
    departmentFilter,
    statusFilter,
    fetchEmployees,
    showSplash,
  ]);

  const handleSelectExcelFile = async (file: File) => {
    try {
      await analyzeEmployeeFile(file);
    } catch (err: unknown) {
      showSplash(resolveUserErrorMessage(err, "Không thể đọc file Excel."), "error");
    }
  };

  const handleConfirmImport = async () => {
    if (!diffResult) return;
    try {
      const summary = await batchImportEmployees(payloadsToCommit);
      const skippedUpdates = diffResult.updated.length - selectedUpdateCodes.size;

      pushTableAlert({
        severity: diffResult.invalid.length > 0 ? "warning" : "success",
        title: "Kết quả Import danh sách nhân viên",
        summary: `Thêm mới ${summary.insertedCount} nhân viên, cập nhật ${summary.updatedCount} nhân viên, giữ nguyên ${diffResult.unchanged.length + skippedUpdates} nhân viên.`,
        details:
          diffResult.invalid.length > 0
            ? [`Có ${diffResult.invalid.length} dòng lỗi định dạng đã được bỏ qua.`]
            : undefined,
      });

      showSplash("Đã lưu dữ liệu nhân viên thành công.", "success");
      setPage(1);
      resetDiff();
    } catch (err: unknown) {
      showSplash(resolveUserErrorMessage(err, "Import danh sách nhân viên thất bại."), "error");
    }
  };

  const handleSaveEmployee = async (payload: EmployeeUpsertPayload, id?: string) => {
    try {
      await createOrUpdateEmployee(payload, id);
      showSplash(id ? "Đã cập nhật hồ sơ nhân viên." : "Đã thêm nhân viên mới.", "success");
    } catch (err: unknown) {
      showSplash(resolveUserErrorMessage(err, "Lưu hồ sơ nhân viên thất bại."), "error");
      throw err;
    }
  };

  const handleConfirmSoftDelete = async (
    emp: Employee,
    payload: { leaveDate: string; leaveReason: string }
  ) => {
    try {
      await softDeleteEmployee(emp.id, payload);
      pushTableAlert({
        severity: "info",
        title: `Đã cập nhật nghỉ việc: ${emp.employeeCode} - ${emp.fullName}`,
        summary:
          "Bản sao lưu trạng thái cũ đã được lưu tự động. Nếu thao tác nhầm, mở Lịch sử Backup để hoàn tác nguyên trạng.",
      });
      showSplash("Đã cập nhật trạng thái nghỉ việc.", "success");
    } catch (err: unknown) {
      showSplash(resolveUserErrorMessage(err, "Thao tác thất bại."), "error");
      throw err;
    }
  };

  const handleRestoreSnapshot = async (
    employeeId: string,
    auditLogId: string,
    targetState: "before" | "after"
  ) => {
    try {
      await restoreEmployeeSnapshot(employeeId, auditLogId, targetState);
      pushTableAlert({
        severity: "success",
        title: "Đã khôi phục dữ liệu từ bản sao lưu",
        summary:
          "Các thông số gốc (ngày gia nhập, lương cơ bản, chức vụ, trạng thái làm việc) đã được hoàn tác chính xác.",
      });
      showSplash("Khôi phục bản sao lưu thành công.", "success");
    } catch (err: unknown) {
      showSplash(resolveUserErrorMessage(err, "Khôi phục dữ liệu thất bại."), "error");
      throw err;
    }
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    branchFilter !== "all" ||
    departmentFilter !== "all" ||
    statusFilter !== "active";

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setBranchFilter("all");
    setDepartmentFilter("all");
    setStatusFilter("active");
    setPage(1);
  };

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
        Quản lý Danh sách Nhân viên
      </Typography>

      <TablePersistentAlert alert={tableAlert} onDismiss={dismissTableAlert} />

      {filterOptions.unconfiguredPositions.length > 0 && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button component={Link} href="/payroll-rules" color="inherit" size="small">
              Cấu hình ngay
            </Button>
          }
        >
          Có chức vụ chưa được khai báo khung hoa hồng:{" "}
          <strong>{filterOptions.unconfiguredPositions.join(", ")}</strong>. Hoa hồng của các chức
          vụ này sẽ tạm tính là 0đ.
        </Alert>
      )}

      <EmployeeToolbar
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        branchFilter={branchFilter}
        onBranchFilterChange={(val: string) => {
          setBranchFilter(val);
          setDepartmentFilter("all");
          setPage(1);
        }}
        departmentFilter={departmentFilter}
        onDepartmentFilterChange={(val: string) => {
          setDepartmentFilter(val);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusFilterChange={(val: EmployeeStatusFilter) => {
          setStatusFilter(val);
          setPage(1);
        }}
        branches={filterOptions.branches}
        departments={filterOptions.departments}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        onSelectExcelFile={handleSelectExcelFile}
        onOpenCreateDialog={() => {
          setEditingEmployee(null);
          setFormOpen(true);
        }}
        onOpenGlobalHistory={() => {
          setHistoryEmployee(null);
          setHistoryOpen(true);
        }}
        isReadingExcel={isReading}
      />

      {loading && employees.length === 0 ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <EmployeeTable
            employees={employees}
            policy={payrollPolicy}
            onEdit={(emp: Employee) => {
              setEditingEmployee(emp);
              setFormOpen(true);
            }}
            onSoftDelete={(emp: Employee) => setSoftDeleteTarget(emp)}
            onViewHistory={(emp: Employee) => {
              setHistoryEmployee(emp);
              setHistoryOpen(true);
            }}
          />

          <Paper
            variant="outlined"
            sx={{
              mt: 2,
              px: 2.5,
              py: 1.5,
              borderRadius: 3,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Typography variant="caption" color="text.secondary">
                Hiển thị <strong>{employees.length}</strong> /{" "}
                <strong>{pagination.totalItems}</strong> nhân viên (Trang{" "}
                <strong>{pagination.page}</strong> / <strong>{pagination.totalPages}</strong>)
              </Typography>

              <FormControl size="small" sx={{ minWidth: 105 }}>
                <Select<string>
                  value={String(limit)}
                  onChange={(e: SelectChangeEvent<string>) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                >
                  <MenuItem value="10">10 / trang</MenuItem>
                  <MenuItem value="15">15 / trang</MenuItem>
                  <MenuItem value="30">30 / trang</MenuItem>
                  <MenuItem value="50">50 / trang</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Pagination
              count={pagination.totalPages}
              page={page}
              onChange={(_, value: number) => setPage(value)}
              color="primary"
              shape="rounded"
              size="small"
              disabled={loading}
            />
          </Paper>
        </>
      )}

      <EmployeeFormDialog
        open={formOpen}
        editingEmployee={editingEmployee}
        submitting={submitting}
        branchOptions={filterOptions.branches}
        departmentOptions={filterOptions.departments}
        positionOptions={filterOptions.standardPositions}
        unconfiguredPositions={filterOptions.unconfiguredPositions}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveEmployee}
      />

      <EmployeeSoftDeleteDialog
        employee={softDeleteTarget}
        submitting={submitting}
        onClose={() => setSoftDeleteTarget(null)}
        onConfirm={handleConfirmSoftDelete}
      />

      <EmployeeHistoryDialog
        open={historyOpen}
        targetEmployee={historyEmployee}
        submitting={submitting}
        fetchHistory={fetchEmployeeHistory}
        onRestore={handleRestoreSnapshot}
        onClose={() => setHistoryOpen(false)}
      />

      <EmployeeImportDiffDialog
        diffResult={diffResult}
        selectedUpdateCodes={selectedUpdateCodes}
        submitting={submitting}
        onToggleUpdateCode={toggleUpdateCode}
        onSelectAllUpdates={selectAllUpdates}
        onClose={resetDiff}
        onConfirmCommit={handleConfirmImport}
        payloadsToCommit={payloadsToCommit}
        fetchImportBatches={fetchImportBatches}
        onRollbackBatch={rollbackImportBatch}
      />

      <SplashSnackbar alert={alert} onClose={closeSplash} />
    </Container>
  );
}