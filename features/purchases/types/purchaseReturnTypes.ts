// The answers and requests of the purchase return endpoints. Money is whole rupees.

export type PurchaseReturnLineRequest = { variantId: string; quantity: number };

export type CreatePurchaseReturnRequest = {
  storeId: string;
  vendorId: string;
  returnDate: string;
  clientTransactionId: string;
  vendorReference: string | null;
  note: string | null;
  lines: PurchaseReturnLineRequest[];
};

export type PurchaseReturnLineResponse = {
  lineNumber: number;
  variantId: string;
  barcode: string;
  productName: string;
  sizeCode: string;
  quantity: number;
  unitCostAmount: number;
  amountAmount: number;
};

export type PurchaseReturnResponse = {
  id: string;
  storeId: string;
  storeName: string;
  vendorId: string;
  vendorName: string;
  documentNumber: number;
  returnDate: string;
  statusCode: string;
  vendorReference: string | null;
  note: string | null;
  totalQuantity: number;
  totalAmount: number;
  lines: PurchaseReturnLineResponse[];
};

export type PurchaseReturnReportRowResponse = {
  documentId: string;
  documentNumber: number;
  returnDate: string;
  storeId: string;
  storeName: string;
  vendorId: string;
  vendorName: string;
  vendorReference: string | null;
  productCode: string;
  productName: string;
  sizeCode: string;
  quantity: number;
  unitCostAmount: number;
  amountAmount: number;
};

export type PurchaseReturnReportResponse = { isTruncated: boolean; rows: PurchaseReturnReportRowResponse[] };

export type VendorLookupItemResponse = { id: string; code: string; name: string; phone: string | null };
