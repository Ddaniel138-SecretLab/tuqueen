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
export type CommissionCalculationType = "PERCENT_REVENUE" | "FIXED_AMOUNT";

export type CommissionWorkDaysMode =
  | "NONE"
  | "MIN_THRESHOLD"
  | "PRORATE_STANDARD_CAPPED"
  | "PRORATE_STANDARD_UNCAPPED"
  | "ACTUAL_POOL_SHARE";

export type CommissionRevenueSource =
  | "BRANCH_REVENUE"
  | "COMPANY_REVENUE"
  | "INDIVIDUAL_REVENUE";

export type CommissionRoundingMode = "EXACT_UNIT" | "ROUND_THOUSAND";

export interface CommissionRule {
  id: string;
  position: string;
  revenueSource: CommissionRevenueSource;
  calculationType: CommissionCalculationType;
  commissionRate: number;
  fixedAmount: number;
  minRevenueThreshold: number;
  workDaysMode: CommissionWorkDaysMode;
  minWorkDays: number;
  note: string | null;
  isActive: boolean;
  updatedAt?: string;
}

export interface CommissionRuleUpsertPayload {
  position: string;
  revenueSource: CommissionRevenueSource;
  calculationType: CommissionCalculationType;
  commissionRate: number;
  fixedAmount: number;
  minRevenueThreshold: number;
  workDaysMode: CommissionWorkDaysMode;
  minWorkDays: number;
  note: string | null;
  isActive: boolean;
}

export interface MonthlyRevenueInput {
  yearMonth: string; // YYYY-MM
  /** Doanh thu từng chi nhánh: key = tên chi nhánh, value = VNĐ */
  branchRevenues: Record<string, number>;
  /** Doanh thu chung/online ngoài chi nhánh (nếu có) */
  extraCompanyRevenue?: number;
  /** Nếu nhập tay tổng công ty thì ưu tiên số này; nếu null/undefined sẽ tự cộng từ các chi nhánh */
  companyTotalRevenueOverride?: number | null;
}

export interface EmployeeCommissionInput {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  position: string;
  branch: string | null;
  /** Ngày công thực tế (hỗ trợ số lẻ 0.25, 0.5 và tăng ca vượt công chuẩn) */
  actualWorkDays: number;
  /** Doanh thu cá nhân từ Excel (chỉ dùng nếu chức vụ chọn INDIVIDUAL_REVENUE) */
  individualRevenue?: number;
  /** Đánh dấu nhân viên có đủ điều kiện hưởng trong kỳ hay không (VD: chưa nghỉ trước cut-off) */
  isEligible?: boolean;
  ineligibleReason?: string;
}

export interface EmployeeCommissionResult {
  employeeId: string;
  commissionAmount: number;
  appliedRuleId: string | null;
  appliedRevenueSource: CommissionRevenueSource | null;
  appliedWorkDaysMode: CommissionWorkDaysMode | null;
  /** Doanh thu gốc được dùng để tính (doanh thu chi nhánh / công ty / cá nhân) */
  referenceRevenue: number;
  /** Tổng quỹ hoa hồng trích ra cho nhóm chức vụ (hoặc của cá nhân) */
  groupPoolAmount: number;
  /** Số nhân sự hợp lệ cùng chia quỹ trong nhóm */
  eligibleGroupCount: number;
  /** Tổng ngày công thực tế của nhóm hợp lệ */
  totalGroupWorkDays: number;
  /** Ngày công chuẩn của kỳ lương */
  standardWorkDays: number;
  /** Hệ số ngày công áp dụng (VD: 1, 0.9615, 1.0577...) */
  workDaysMultiplier: number;
  /** Chuỗi giải trình công thức để kế toán/nhân viên đối soát */
  explanation: string;
}

export type PayrollPeriodStatus =
  | "NOT_CREATED"       // Chưa tạo bảng lương tháng đó
  | "MISSING_REVENUE"   // Đã có bảng công nhưng chưa nhập doanh thu / chưa chia hoa hồng
  | "DRAFT_CALCULATED"  // Đã tính tạm, chưa chốt Snapshot (vẫn nhận công thức mới)
  | "LOCKED_SNAPSHOT"   // Đã chốt Snapshot (đóng băng công thức + doanh thu + kết quả)
  | "SKIPPED";          // Đã đánh dấu bỏ qua kỳ này

export interface PayrollPeriodSummary {
  yearMonth: string; // YYYY-MM
  status: PayrollPeriodStatus;
  hasAttendanceData: boolean;
  hasRevenueData: boolean;
  isCommissionCalculated: boolean;
  snapshotLockedAt?: string | null;
}

export interface MonthlyCommissionSnapshot {
  yearMonth: string;
  lockedAt: string;
  standardWorkDays: number;
  roundingMode: CommissionRoundingMode;
  revenuesSnapshot: MonthlyRevenueInput;
  rulesSnapshot: CommissionRule[];
  resultsSnapshot: EmployeeCommissionResult[];
}

export interface SeniorityTier {
  id: string;
  name: string;
  minMonths: number;
  maxMonths: number | null;
  bonusPercentBaseSalary: number;
  note: string | null;
  updatedAt?: string;
}

export type SeniorityTierUpsertPayload = Omit<SeniorityTier, "id" | "updatedAt">;

export type SeniorityBaseDateType = "joinDate" | "officialJoinDate";
export type SeniorityCountingMode = "EXACT_DAY" | "CALENDAR_MONTH";
export type SeniorityRejoinPolicy = "rejoin_reset" | "keep_original";
export type SeniorityResignedPolicy = "exclude_resigned" | "paid_if_eligible";
export type ScheduleMonthOffset = 0 | 1; // 0: Trong tháng lương (T), 1: Tháng kế tiếp (T+1)

export interface PayrollPolicySettings {
  seniorityBaseDate: SeniorityBaseDateType;
  seniorityCountingMode: SeniorityCountingMode;
  seniorityRejoinPolicy: SeniorityRejoinPolicy;
  seniorityResignedPolicy: SeniorityResignedPolicy;

  // Lịch chốt (Cut-off) & Thanh toán Khung Hoa hồng (31 = Ngày cuối tháng 28/29/30/31)
  commissionCutoffDay: number;
  commissionCutoffMonthOffset: ScheduleMonthOffset;
  commissionPayoutDay: number;
  commissionPayoutMonthOffset: ScheduleMonthOffset;

  // Lịch chốt (Cut-off) & Thanh toán Thưởng Thâm niên (31 = Ngày cuối tháng 28/29/30/31)
  seniorityCutoffDay: number;
  seniorityCutoffMonthOffset: ScheduleMonthOffset;
  seniorityPayoutDay: number;
  seniorityPayoutMonthOffset: ScheduleMonthOffset;

  updatedAt?: string;
}

export interface PayrollRulesOverviewResponse {
  commissionRules: CommissionRule[];
  seniorityTiers: SeniorityTier[];
  policy: PayrollPolicySettings;
  importedPositions: string[];
  unconfiguredPositions: string[];
}

export interface PayrollMonthlySnapshot {
  month: string; // YYYY-MM
  commissionRules: CommissionRule[];
  seniorityTiers: SeniorityTier[];
  policy: PayrollPolicySettings;
  revenuesSnapshot?: MonthlyRevenueInput | null;
  roundingMode?: CommissionRoundingMode;
  commissionCutoffDate: string; // YYYY-MM-DD
  commissionPayoutDate: string; // YYYY-MM-DD
  seniorityCutoffDate: string; // YYYY-MM-DD
  seniorityPayoutDate: string; // YYYY-MM-DD
  isLocked: boolean;
  isSkipped?: boolean;
  note: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type PayoutPaymentStatus = "PENDING" | "PAID";

export interface MonthlyPayrollPayoutRecord {
  id: string;
  month: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branch?: string | null;
  position: string;
  baseSalarySnapshot: number;
  revenueAmount: number;
  workDays: number;
  standardWorkDaysSnapshot: number;
  appliedCommissionRule: CommissionRule | null;
  commissionAmount: number;
  commissionExplanation?: string | null;
  seniorityMonths: number;
  appliedSeniorityTier: SeniorityTier | null;
  seniorityBonusAmount: number;
  totalPayoutAmount: number;
  paymentStatus: PayoutPaymentStatus;
  paidAt: string | null;
  commissionPaymentStatus?: PayoutPaymentStatus;
  commissionPaidAt?: string | null;
  seniorityPaymentStatus?: PayoutPaymentStatus;
  seniorityPaidAt?: string | null;
  paymentNote: string | null;
  updatedAt?: string;
}

export type PayrollBackupScope = "COMMISSION" | "SENIORITY" | "FULL_PAYOUT";

export interface PayrollBackupRecord {
  id: string;
  month: string;
  scope: PayrollBackupScope;
  label: string;
  recordCount: number;
  createdAt: string;
}

export type PayrollAuditEntityType =
  | "COMMISSION_RULE"
  | "SENIORITY_TIER"
  | "SENIORITY_POLICY"
  | "MONTHLY_SNAPSHOT"
  | "EXCEL_IMPORT";

export type PayrollAuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "RESTORE"
  | "SNAPSHOT_LOCK"
  | "SNAPSHOT_SYNC"
  | "IMPORT";

export interface PayrollRuleAuditLog {
  id: string;
  entityType: PayrollAuditEntityType;
  entityId: string;
  entityLabel: string;
  action: PayrollAuditAction;
  beforeState: unknown;
  afterState: unknown;
  summary: string;
  createdAt: string;
}

export interface PayrollHistoryResponse {
  month: string;
  availableMonths: string[];
  snapshot: PayrollMonthlySnapshot | null;
  payouts: MonthlyPayrollPayoutRecord[];
  auditLogs: PayrollRuleAuditLog[];
  backups?: PayrollBackupRecord[];
  previousMonthAlert?: {
    month: string;
    status: "NOT_CREATED" | "OPEN";
  } | null;
}

export interface ExcelPayoutImportRow {
  employeeCode: string;
  employeeName?: string;
  revenueAmount: number;
  workDays: number;
}