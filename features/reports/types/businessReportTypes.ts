// The answers of the business report endpoints (the Sales Report, Stock Position). Money is whole rupees.

export type SalesGroupByCode = "DAY" | "WEEK" | "MONTH";

export type SalesSummaryRowResponse = {
  periodStart: string;
  storeId: string;
  storeName: string;
  invoiceCount: number;
  grossAmount: number;
  discountAmount: number;
  returnAmount: number;
  netSalesAmount: number;
  costAmount: number;
};

export type SalesSummaryResponse = {
  groupByCode: SalesGroupByCode;
  storeId: string | null;
  rows: SalesSummaryRowResponse[];
};

export type SalesReportQuery = {
  storeId?: string;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  product?: string;
  vendorId?: string;
  brandId?: string;
  categoryId?: string;
  genderId?: string;
  seasonId?: string;
  salesmanId?: string;
};

export type SalesDimensionCode = "PRODUCT" | "VENDOR" | "CATEGORY" | "GENDER" | "SEASON" | "SALESMAN";

export type SalesByGroupRowResponse = {
  groupKey: string;
  groupName: string;
  groupCode: string;
  storeId: string;
  storeName: string;
  quantitySold: number;
  quantityReturned: number;
  netSalesAmount: number;
  costAmount: number;
};

export type SalesByGroupResponse = {
  dimensionCode: SalesDimensionCode;
  isTruncated: boolean;
  rows: SalesByGroupRowResponse[];
  topGroups: { groupKey: string; groupName: string; netQuantity: number; netSalesAmount: number; costAmount: number }[];
};

export type SalesInvoiceReportRowResponse = {
  invoiceId: string;
  invoiceNo: string;
  docType: string;
  occurredAt: string;
  storeId: string;
  storeName: string;
  salesmanName: string | null;
  quantity: number;
  discountAmount: number;
  netSalesAmount: number;
  costAmount: number;
};

export type SalesInvoiceReportResponse = {
  isTruncated: boolean;
  rows: SalesInvoiceReportRowResponse[];
};

export type SalesFilterOption = { id: string; name: string };

export type SalesFilterOptionsResponse = {
  vendors: SalesFilterOption[];
  categories: SalesFilterOption[];
  genders: SalesFilterOption[];
  seasons: SalesFilterOption[];
  salesmen: SalesFilterOption[];
};

export type CutSizeRowResponse = {
  productId: string;
  productCode: string;
  productName: string;
  colorName: string | null;
  storeId: string;
  storeName: string;
  availableSizes: string;
  missingSizes: string;
  missingSizeCount: number;
  totalSizeCount: number;
  pieceCount: number;
  costValueAmount: number;
  saleValueAmount: number;
};

export type CutSizeResponse = {
  storeId: string | null;
  isTruncated: boolean;
  rows: CutSizeRowResponse[];
};

export type StockAgingRowResponse = {
  productId: string;
  productCode: string;
  productName: string;
  storeId: string;
  storeName: string;
  piecesUpTo30: number;
  pieces31To60: number;
  pieces61To90: number;
  pieces91To180: number;
  piecesOver180: number;
  pieceCount: number;
  oldestDays: number;
  costValueAmount: number;
  costValueOver90Amount: number;
  sizes: string;
  saleValueAmount: number;
};

export type StockAgingResponse = {
  storeId: string | null;
  isTruncated: boolean;
  rows: StockAgingRowResponse[];
};

export type StockGroupByCode = "STORE" | "CATEGORY" | "BRAND" | "SEASON" | "GENDER" | "PRODUCT" | "DETAIL";

export type StockPositionRowResponse = {
  groupKey: string;
  groupName: string;
  storeId: string;
  storeName: string;
  pieceCount: number;
  costValueAmount: number;
  saleValueAmount: number;
  colorName?: string | null; // only when grouped by product and size
  sizeCode?: string | null;
  barcode?: string | null;
};

export type StockPositionResponse = {
  groupByCode: StockGroupByCode;
  storeId: string | null;
  isTruncated: boolean;
  rows: StockPositionRowResponse[];
};

export type DeadStockRowResponse = {
  productId: string;
  productCode: string;
  productName: string;
  storeId: string;
  storeName: string;
  piecesInStock: number;
  piecesSold: number;
  lastSoldOn: string | null;
  costValueAmount: number;
  saleValueAmount: number;
};

export type DeadStockResponse = {
  storeId: string | null;
  minimumQuantitySold: number;
  isTruncated: boolean;
  rows: DeadStockRowResponse[];
};
