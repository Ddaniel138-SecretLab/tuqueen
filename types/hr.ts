export interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  branch: string | null;
  department: string | null;
  position: string;
  level: string | null;
  joinDate: string; // ISO YYYY-MM-DD
  branchJoinDate: string | null;
  officialJoinDate: string | null;
  baseSalary: number;
  bankName: string;
  bankAccountNumber: string;
  leaveDate: string | null; // ISO YYYY-MM-DD
  rejoinDate: string | null; // ISO YYYY-MM-DD (managed on web)
  leaveReason: string | null;
  isResigned: boolean;
  updatedAt?: string;
}

export type EmployeeUpsertPayload = Omit<Employee, "id" | "updatedAt">;

export interface FieldChange {
  field: keyof EmployeeUpsertPayload;
  label: string;
  oldValue: string | number | boolean | null;
  newValue: string | number | boolean | null;
}

export interface EmployeeDiffItem {
  rowNumber: number;
  employeeCode: string;
  incoming: EmployeeUpsertPayload;
  existing?: Employee;
  changes: FieldChange[];
  requiresRejoinConfirm?: boolean;
}

export interface InvalidExcelRow {
  rowNumber: number;
  rawIdentifier: string;
  reasons: string[];
}

export interface EmployeeImportDiffResult {
  totalRows: number;
  added: EmployeeDiffItem[];
  updated: EmployeeDiffItem[];
  unchanged: EmployeeDiffItem[];
  invalid: InvalidExcelRow[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface EmployeeFilterOptions {
  branches: string[];
  departments: string[];
  standardPositions: string[];
  unconfiguredPositions: string[];
}

export type EmployeeStatusFilter = "active" | "resigned" | "all";

export interface EmployeeListQuery {
  page?: number;
  limit?: number;
  search?: string;
  branch?: string;
  department?: string;
  status?: EmployeeStatusFilter;
}

export interface EmployeeListResponse {
  employees: Employee[];
  pagination: PaginationMeta;
  filterOptions: EmployeeFilterOptions;
}

export type EmployeeAuditAction =
  | "CREATE"
  | "UPDATE"
  | "SOFT_DELETE"
  | "RESTORE"
  | "BATCH_IMPORT";

export interface EmployeeAuditLog {
  id: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
  action: EmployeeAuditAction;
  reason: string | null;
  changedFields: string[];
  beforeData: Employee | null;
  afterData: Employee | null;
  createdAt: string;
}

export interface EmployeeHistoryQuery {
  search?: string;
  date?: string;
  timeFrom?: string;
  timeTo?: string;
  action?: EmployeeAuditAction | "all";
  page?: number;
  limit?: number;
}

export interface EmployeeHistoryResponse {
  logs: EmployeeAuditLog[];
  pagination: PaginationMeta;
}

export interface EmployeeImportFieldChange {
  field: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface EmployeeImportDiffItem {
  employeeCode: string;
  incoming: EmployeeUpsertPayload;
  changes: EmployeeImportFieldChange[];
}

export interface EmployeeImportBatchRecord {
  id: string;
  fileName: string | null;
  insertedCount: number;
  updatedCount: number;
  insertedIds: string[];
  previousSnapshots: Employee[];
  createdAt: string;
}