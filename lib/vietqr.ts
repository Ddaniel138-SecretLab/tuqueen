import { BankingRequest } from "@/types/banking";

const BANK_CODE_MAP: Record<string, string> = {
  vcb: "VCB",
  vietcombank: "VCB",
  tcb: "TCB",
  techcombank: "TCB",
  mb: "MB",
  mbbank: "MB",
  sacombank: "STB",
  stb: "STB",
  vib: "VIB",
  "woori bank": "WVN",
  woori: "WVN",
  wooribank: "WVN",
  acb: "ACB",
  bidv: "BIDV",
  vietinbank: "ICB",
  ctg: "ICB",
  icb: "ICB",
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

export function buildVietQrUrl(req: BankingRequest): string {
  const bankId = normalizeBankCode(req.bank);
  const accountNo = req.stk.replace(/\s+/g, "");
  const params = new URLSearchParams({
    amount: String(req.pay || 0),
    addInfo: req.info || "",
    accountName: req.name || "",
  });

  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?${params.toString()}`;
}