export const BalanceSideCodes = { debit: "DEBIT", credit: "CREDIT", all: "ALL" } as const;
export type BalanceSideCode = (typeof BalanceSideCodes)[keyof typeof BalanceSideCodes];

// Shapes of the account report, accounting period and cash and bank APIs (backend EFootwear.BLL/Accounting/Contracts).
// Every figure is derived from journal lines by the server. Amounts are whole rupees, always positive, with a side next to them.

export type AccountingPeriodResponse = {
  periodStart: string;
  statusCode: "OPEN" | "CLOSED";
  closedAt: string | null;
  closedByName: string | null;
};

export type ChangeAccountingPeriodRequest = { periodStart: string };

export type CashAndBankAccountBalanceResponse = {
  accountId: string;
  accountCode: string;
  accountTitle: string;
  kindCode: "CASH" | "BANK";
  storeId: string | null;
  storeName: string | null;
  balanceAmount: number;
  balanceSideCode: BalanceSideCode;
};

export type CashAndBankBalancesResponse = {
  asOfDate: string;
  storeId: string | null;
  accounts: CashAndBankAccountBalanceResponse[];
  totalCashAmount: number;
  totalBankAmount: number;
};
