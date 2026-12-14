import { BankingRequest } from "@/types/banking";

interface VietQrPayload {
  bank: string;
  stk: string;
  name?: string;
  pay?: number;
  info?: string;
}

const BANK_CODE_MAP: Record<string, string> = {
  mbbank: "MB",
  mb: "MB",
  vietcombank: "VCB",
  vcb: "VCB",
  bidv: "BIDV",
  vietinbank: "ICB",
  ctg: "ICB",
  icb: "ICB",
  techcombank: "TCB",
  tcb: "TCB",
  acb: "ACB",
  vpbank: "VPB",
  vpb: "VPB",
  tpbank: "TPB",
  tpb: "TPB",
  agribank: "VBA",
  hdbank: "HDB",
  ocb: "OCB",
  msb: "MSB",
  shb: "SHB",
  seabank: "SEAB",
  eximbank: "EIB",
};

export function normalizeBankCode(rawBank: string): string {
  const cleaned = rawBank.trim().toLowerCase();
  return BANK_CODE_MAP[cleaned] || rawBank.trim().toUpperCase();
}

export function sanitizeTransferNote(note: string): string {
  return note
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, 25); // Banking apps often reject QR notes longer than 25 chars
}

function createVietQrUrl(payload: VietQrPayload): string {
  const bankId = normalizeBankCode(payload.bank);
  const accountNo = payload.stk.replace(/\s+/g, "");
  const params = new URLSearchParams({
    amount: String(payload.pay || 0),
    addInfo: payload.info || "",
    accountName: payload.name || "",
  });

  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?${params.toString()}`;
}

export function buildVietQrUrl(req: BankingRequest): string {
  return createVietQrUrl(req);
}

export function buildEmployeeVietQrUrl(params: {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  note: string;
}): string | null {
  if (params.amount <= 0 || !params.accountNumber.trim()) return null;

  return createVietQrUrl({
    bank: params.bankName,
    stk: params.accountNumber,
    name: sanitizeTransferNote(params.accountHolder),
    pay: Math.round(params.amount),
    info: sanitizeTransferNote(params.note),
  });
}