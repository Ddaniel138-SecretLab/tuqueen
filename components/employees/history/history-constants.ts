import { Employee, EmployeeAuditAction } from "@/types/hr";

export interface ActionVisualConfig {
  label: string;
  chipColor: "default" | "primary" | "warning" | "error" | "success" | "info";
  accentHex: string;
  tintBg: string;
}

export const ACTION_VISUAL_MAP: Record<EmployeeAuditAction, ActionVisualConfig> = {
  CREATE: {
    label: "Tạo mới",
    chipColor: "success",
    accentHex: "#2e7d32",
    tintBg: "rgba(46, 125, 50, 0.04)",
  },
  UPDATE: {
    label: "Chỉnh sửa",
    chipColor: "primary",
    accentHex: "#1565c0",
    tintBg: "rgba(21, 101, 192, 0.04)",
  },
  SOFT_DELETE: {
    label: "Đánh dấu nghỉ việc",
    chipColor: "error",
    accentHex: "#c62828",
    tintBg: "rgba(198, 40, 40, 0.04)",
  },
  RESTORE: {
    label: "Khôi phục bản sao lưu",
    chipColor: "info",
    accentHex: "#0277bd",
    tintBg: "rgba(2, 119, 189, 0.04)",
  },
  BATCH_IMPORT: {
    label: "Import Excel",
    chipColor: "warning",
    accentHex: "#ef6c00",
    tintBg: "rgba(239, 108, 0, 0.04)",
  },
};

export const KEY_VN_MAP: Record<string, string> = {
  fullName: "Họ tên",
  branch: "Chi nhánh",
  department: "Bộ phận",
  position: "Chức vụ",
  level: "Cấp bậc",
  joinDate: "Ngày gia nhập",
  branchJoinDate: "Ngày vào chi nhánh",
  officialJoinDate: "Ngày chính thức",
  baseSalary: "Lương cơ bản",
  bankName: "Ngân hàng",
  bankAccountNumber: "Số tài khoản",
  leaveDate: "Ngày nghỉ việc",
  rejoinDate: "Ngày gia nhập lại",
  leaveReason: "Lý do nghỉ",
  isResigned: "Trạng thái nghỉ",
};

export function formatHistoryFieldVal(key: string, emp: Employee | null): string {
  if (!emp) return "(Trống)";
  const val = emp[key as keyof Employee];
  if (val === null || val === undefined || val === "") return "(Trống)";
  if (key === "baseSalary") return `${Number(val).toLocaleString("vi-VN")} đ`;
  if (key === "isResigned") return val ? "Đã nghỉ việc" : "Đang làm việc";
  return String(val);
}