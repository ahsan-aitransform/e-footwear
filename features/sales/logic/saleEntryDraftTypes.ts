// The shape of a sale entry kept in the browser (Part 23) and of the entry the View Invoices screen prepares when a posted sale is corrected
// ("void and re-enter"). One definition, used by the workspace hook and by the correction builder.
import type { SaleEntryLine } from "./saleEntryLines";
import type { SaleCustomerLookupResponse, SalePaymentMethodCode, SalePrintFormatCode, SalePrintLanguageCode } from "../types/saleTypes";

export type SaleHeaderState = {
  saleDate: string;
  customer: SaleCustomerLookupResponse | null;
  salesmanStaffId: string | null;
  walkInCustomerName: string;
  walkInCustomerMobile: string;
  posTerminalDeviceId: string | null;
  description: string;
  // Free shopping bags to give with the sale (New Sale only). A browser draft saved before bags existed has none.
  shoppingBagCount?: number;
};

export type PaymentRowState = {
  rowKey: string;
  paymentMethodCode: SalePaymentMethodCode;
  paymentAccountId: string;
  receivedAmount: number | null;
  referenceNumber: string;
};

export type SalePrintChoices = {
  formatCode: SalePrintFormatCode;
  languageCode: SalePrintLanguageCode;
  includeGatePass: boolean;
};

// Set while a posted sale is being corrected: saving then voids that invoice (with the reason) and posts this entry in one transaction.
// `shoppingBagCount` are the bags the old invoice holds: voiding it puts them back, so the corrected sale may use them.
export type InvoiceBeingCorrected = { invoiceId: string; invoiceNumber: number; shoppingBagCount?: number };

export type SaleEntryDraft = {
  clientTransactionId: string;
  header: SaleHeaderState;
  lines: SaleEntryLine[];
  paymentRows: PaymentRowState[];
  printOverrides: Partial<SalePrintChoices>;
  invoiceBeingCorrected: InvoiceBeingCorrected | null;
  voidReason: string;
};
