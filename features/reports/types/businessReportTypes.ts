// The answers of the business report endpoints (Sales Summary, Sales by Product, Stock Position). Money is whole rupees.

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

export type SalesByProductRowResponse = {
  productId: string;
  productCode: string;
  productName: string;
  storeId: string;
  storeName: string;
  quantitySold: number;
  quantityReturned: number;
  netSalesAmount: number;
  costAmount: number;
};

export type SalesByProductTopResponse = {
  productId: string;
  productName: string;
  netQuantity: number;
  netSalesAmount: number;
  costAmount: number;
};

export type SalesByProductResponse = {
  storeId: string | null;
  isTruncated: boolean;
  rows: SalesByProductRowResponse[];
  topProducts: SalesByProductTopResponse[];
};

export type StockGroupByCode = "STORE" | "CATEGORY" | "BRAND" | "SEASON" | "GENDER" | "PRODUCT";

export type StockPositionRowResponse = {
  groupKey: string;
  groupName: string;
  storeId: string;
  storeName: string;
  pieceCount: number;
  costValueAmount: number;
  saleValueAmount: number;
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
};

export type DeadStockResponse = {
  storeId: string | null;
  minimumQuantitySold: number;
  isTruncated: boolean;
  rows: DeadStockRowResponse[];
};
