export interface BankingRequest {
  id: string;
  rowNumber: number;
  date: string;
  requester: string;
  stk: string;
  bank: string;
  name: string;
  pay: number;
  payDisplay: string;
  info: string;
  description: string;
  checked: boolean;
}

export interface TableOverview {
  tableName: string;
  summary: {
    totalItems: number;
    checkedCount: number;
    uncheckedCount: number;
  };
  limit: number;
  hasMore: boolean;
  requests: BankingRequest[];
}

export interface OverviewResponse {
  status: "success" | "error";
  mode: "overview";
  tableNames: string[];
  tables: TableOverview[];
  message?: string;
}

export interface DetailResponse {
  status: "success" | "error";
  mode: "detail";
  tableName: string;
  summary: {
    totalAll: number;
    checkedCount: number;
    uncheckedCount: number;
    availableDates: string[];
  };
  appliedFilters: {
    type: string;
    date: string | null;
  };
  pagination: {
    currentPage: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  requests: BankingRequest[];
  message?: string;
}