// GET /api/v1/dashboard. A part is null when the person's role does not show it or they may not have it.
export type DashboardResponse = {
  fromDate: string;
  toDate: string;
  sales: { netSalesAmount: number; billCount: number; returnAmount: number; discountAmount: number; costAmount: number | null } | null;
  storeSales: { storeId: string; storeName: string; netSalesAmount: number; billCount: number }[] | null;
  topProducts: { key: string; name: string; netQuantity: number; netSalesAmount: number }[] | null;
  stock: { pieceCount: number; saleValueAmount: number; costValueAmount: number | null } | null;
  cutSizeArticleCount: number | null;
  approvals: { stockAuditCount: number; claimCount: number } | null;
  cash: { cashAmount: number; bankAmount: number } | null;
  unpaidSalary: { amount: number; staffCount: number } | null;
  ownSales: { billCount: number; pieceCount: number; commissionAmount: number | null } | null;
};
