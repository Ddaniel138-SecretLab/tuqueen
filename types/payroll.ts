export type CutoffPreset = "END_OF_PAYROLL_MONTH" | "YEAR_END" | "TODAY" | "CUSTOM";

export type CommissionBasis = "STANDARD_DIFF" | "ACTUAL_WORKDAYS";

export interface CommissionRule {
  id: string;
  position: string;
  basis: CommissionBasis;
  minVal: number;
  maxVal: number | null;
  amount: number;
}

export interface SeniorityTier {
  id: string;
  minMonths: number;
  maxMonths: number | null;
  bonusPercent: number; 
}

export interface AttendanceImportRow {
  employeeCode: string;
  actualWorkdays: number;
}

export interface OfficialSalaryImportRow {
  employeeCode: string;
  officialSalary: number;
}