import {
    CommissionRevenueSource,
    CommissionRoundingMode,
    CommissionWorkDaysMode,
} from "@/types/hr";

/**
 * ============================================================================
 * [CẤU HÌNH DEFAULT NGUỒN DOANH THU]
 * Sau này bạn chỉ cần đổi giá trị hằng số bên dưới thành 1 trong 3 giá trị:
 * - "BRANCH_REVENUE"     : Doanh thu theo Chi nhánh (mặc định hiện tại)
 * - "COMPANY_REVENUE"    : Tổng doanh thu Toàn công ty
 * - "INDIVIDUAL_REVENUE" : Doanh thu Cá nhân (từ Excel)
 * Tất cả các options khác vẫn giữ nguyên trong dropdown để client tùy chọn.
 * ============================================================================
 */
export const DEFAULT_COMMISSION_REVENUE_SOURCE: CommissionRevenueSource = "BRANCH_REVENUE";

export const DEFAULT_COMMISSION_WORK_DAYS_MODE: CommissionWorkDaysMode =
    "PRORATE_STANDARD_CAPPED";

export const DEFAULT_COMMISSION_ROUNDING_MODE: CommissionRoundingMode = "EXACT_UNIT";

/** Nới trần ngày công tối đa trong tháng lên 60 công để hỗ trợ tăng ca & nửa ngày (0.5) */
export const MAX_VALID_WORK_DAYS = 60;

export const COMMISSION_REVENUE_SOURCE_OPTIONS: ReadonlyArray<{
    value: CommissionRevenueSource;
    label: string;
    shortLabel: string;
    description: string;
}> = [
        {
            value: "BRANCH_REVENUE",
            label: "Doanh thu theo Chi nhánh",
            shortLabel: "Theo chi nhánh",
            description:
                "Trích quỹ từ doanh thu tháng của đúng chi nhánh nhân viên làm việc, rồi chia cho nhóm chức vụ tại chi nhánh đó.",
        },
        {
            value: "COMPANY_REVENUE",
            label: "Tổng doanh thu Toàn công ty",
            shortLabel: "Toàn công ty",
            description:
                "Trích quỹ từ tổng doanh thu toàn công ty trong tháng, phù hợp cho Quản lý tổng hoặc khối điều hành chung.",
        },
        {
            value: "INDIVIDUAL_REVENUE",
            label: "Doanh thu Cá nhân (từ Excel)",
            shortLabel: "Theo cá nhân",
            description:
                "Tính trực tiếp dựa trên doanh số riêng của từng nhân viên nhập trong file Excel hàng tháng.",
        },
    ];

export const COMMISSION_WORK_DAYS_MODE_OPTIONS: ReadonlyArray<{
    value: CommissionWorkDaysMode;
    label: string;
    shortLabel: string;
    description: string;
}> = [
        {
            value: "NONE",
            label: "Không phụ thuộc ngày công (Hưởng 100%)",
            shortLabel: "Không xét công",
            description: "Chia đều 100% quỹ cho nhân sự đạt điều kiện, không trừ khi nghỉ hoặc cộng thêm khi tăng ca.",
        },
        {
            value: "MIN_THRESHOLD",
            label: "Đạt số ngày công tối thiểu mới được hưởng",
            shortLabel: "Đạt công tối thiểu",
            description: "Nhân viên đạt từ mức ngày công tối thiểu trở lên mới được tham gia chia đều 100% quỹ.",
        },
        {
            value: "PRORATE_STANDARD_CAPPED",
            label: "Tính tỷ lệ theo công chuẩn (Ngày tháng - 4) — Khóa trần 100%",
            shortLabel: "Theo công chuẩn (Max 100%)",
            description:
                "Thiếu công chuẩn thì tính theo tỷ lệ (hỗ trợ 0.5 công); làm dư/tăng ca hưởng tối đa 100% suất.",
        },
        {
            value: "PRORATE_STANDARD_UNCAPPED",
            label: "Tính tỷ lệ theo công chuẩn (Ngày tháng - 4) — Vượt 100% khi tăng ca",
            shortLabel: "Theo công chuẩn (Có vượt trần)",
            description:
                "Nhân đúng tỷ lệ (Công thực tế / Công chuẩn), kể cả khi tăng ca vượt công chuẩn (VD: 27.5/26 công = 105.77%).",
        },
        {
            value: "ACTUAL_POOL_SHARE",
            label: "Chia trọn 100% quỹ theo Tổng công thực tế của nhóm",
            shortLabel: "Chia theo tổng công thực tế",
            description:
                "Lấy quỹ chia cho tổng ngày công thực tế của cả nhóm rồi nhân công từng người. Đảm bảo chi khớp 100% ngân sách trích.",
        },
    ];