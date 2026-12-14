import {
  Employee,
  EmployeeDiffItem,
  EmployeeImportDiffResult,
  EmployeeUpsertPayload,
  FieldChange,
  InvalidExcelRow,
} from "@/types/hr";
import {
  cleanBankAccount,
  cleanCellString,
  normalizeHeaderKey,
  parseCurrencyNumber,
  parseFlexibleDateToIso,
} from "@/app/helpers/excel-normalizer";

const COMPARED_FIELDS: Array<{ key: keyof EmployeeUpsertPayload; label: string }> = [
  { key: "fullName", label: "Họ tên" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Số điện thoại" },
  { key: "branch", label: "Chi nhánh" },
  { key: "department", label: "Bộ phận" },
  { key: "position", label: "Chức vụ" },
  { key: "level", label: "Level" },
  { key: "joinDate", label: "Ngày gia nhập công ty" },
  { key: "branchJoinDate", label: "Ngày gia nhập chi nhánh" },
  { key: "officialJoinDate", label: "Ngày gia nhập chính thức" },
  { key: "baseSalary", label: "Mức lương cơ bản" },
  { key: "bankName", label: "Ngân hàng" },
  { key: "bankAccountNumber", label: "Số tài khoản" },
  { key: "leaveDate", label: "Nghỉ ngày" },
  { key: "leaveReason", label: "Lý do nghỉ" },
  { key: "isResigned", label: "Trạng thái đã nghỉ" },
];

export function computeEmployeeImportDiff(
  rawRows: Record<string, unknown>[],
  existingEmployees: Employee[]
): EmployeeImportDiffResult {
  const existingMap = new Map<string, Employee>();
  for (const emp of existingEmployees) {
    existingMap.set(emp.employeeCode.toUpperCase(), emp);
  }

  const seenCodes = new Set<string>();
  const added: EmployeeDiffItem[] = [];
  const updated: EmployeeDiffItem[] = [];
  const unchanged: EmployeeDiffItem[] = [];
  const invalid: InvalidExcelRow[] = [];

  rawRows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2;
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      normalized[normalizeHeaderKey(k)] = v;
    }

    const code = cleanCellString(normalized.ma || normalized.ma_nhan_vien)?.toUpperCase();
    const fullName = cleanCellString(normalized.nhan_vien || normalized.ho_ten);

    if (!code && !fullName) return;

    const reasons: string[] = [];
    if (!code) reasons.push("Thiếu Mã nhân viên");
    if (!fullName) reasons.push("Thiếu Họ tên nhân viên");
    if (code && seenCodes.has(code)) reasons.push(`Trùng mã ${code} trong file Excel`);

    const position = cleanCellString(normalized.chuc_vu) || "";
    if (!position) reasons.push("Thiếu Chức vụ");

    const joinDate = parseFlexibleDateToIso(normalized.ngay_gia_nhap_cong_ty);
    if (!joinDate) reasons.push("Sai định dạng Ngày gia nhập công ty");

    const baseSalary = parseCurrencyNumber(normalized.muc_luong);
    if (Number.isNaN(baseSalary) || baseSalary < 0) reasons.push("Mức lương cơ bản không hợp lệ");

    const bankName = cleanCellString(normalized.ngan_hang) || "";
    const bankAccountNumber = cleanBankAccount(normalized.so_tai_khoan_ngan_hang);
    if (!bankName || !bankAccountNumber) reasons.push("Thiếu Ngân hàng hoặc Số tài khoản");

    const rawLeave = cleanCellString(normalized.nghi_ngay);
    const leaveDate = rawLeave ? parseFlexibleDateToIso(rawLeave) : null;
    if (rawLeave && !leaveDate) reasons.push("Sai định dạng cột Nghỉ ngày");

    if (reasons.length > 0 || !code || !fullName || !joinDate) {
      invalid.push({
        rowNumber,
        rawIdentifier: code || fullName || `Dòng ${rowNumber}`,
        reasons,
      });
      return;
    }

    seenCodes.add(code);
    const existing = existingMap.get(code);

    // Keep web-managed rejoinDate since HRM Excel exports do not include it
    const preservedRejoinDate = existing?.rejoinDate ?? null;
    const isResigned = Boolean(
      leaveDate && (!preservedRejoinDate || leaveDate >= preservedRejoinDate)
    );

    const incoming: EmployeeUpsertPayload = {
      employeeCode: code,
      fullName,
      email: cleanCellString(normalized.email),
      phone: cleanCellString(normalized.so_dien_thoai),
      branch: cleanCellString(normalized.chi_nhanh),
      department: cleanCellString(normalized.bo_phan),
      position,
      level: cleanCellString(normalized.level),
      joinDate,
      branchJoinDate: parseFlexibleDateToIso(normalized.ngay_gia_nhap_chi_nhanh),
      officialJoinDate: parseFlexibleDateToIso(normalized.ngay_gia_nhap_chi_nhanh_chinh_thuc),
      baseSalary,
      bankName,
      bankAccountNumber,
      leaveDate,
      rejoinDate: preservedRejoinDate,
      leaveReason: cleanCellString(normalized.ly_do_xin_nghi),
      isResigned,
    };

    if (!existing) {
      added.push({ rowNumber, employeeCode: code, incoming, changes: [] });
      return;
    }

    const changes: FieldChange[] = [];
    for (const { key, label } of COMPARED_FIELDS) {
      if (existing[key] !== incoming[key]) {
        changes.push({
          field: key,
          label,
          oldValue: existing[key],
          newValue: incoming[key],
        });
      }
    }

    const requiresRejoinConfirm = Boolean(existing.isResigned && !incoming.isResigned);

    if (changes.length > 0) {
      updated.push({
        rowNumber,
        employeeCode: code,
        incoming,
        existing,
        changes,
        requiresRejoinConfirm,
      });
    } else {
      unchanged.push({ rowNumber, employeeCode: code, incoming, existing, changes: [] });
    }
  });

  return {
    totalRows: added.length + updated.length + unchanged.length + invalid.length,
    added,
    updated,
    unchanged,
    invalid,
  };
}