"use client";

import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { cn } from "@/lib/utils";
import { getInvoiceTitleLabelKey, getSalePrintLabel, type SalePrintLabelKey } from "../logic/salePrintLabels";
import {
  SaleInvoiceStatusCodes,
  SalePrintFormatCodes,
  SalePrintLanguageCodes,
  type SaleBusinessHeaderResponse,
  type SaleInvoiceLineResponse,
  type SaleInvoiceResponse,
  type SalePrintFormatCode,
  type SalePrintLanguageCode,
} from "../types/saleTypes";
import { PrintPageRule } from "./PrintPageRule";
import styles from "./SaleDocumentPrint.module.css";

export type SalePrintOptions = {
  formatCode: SalePrintFormatCode;
  languageCode: SalePrintLanguageCode;
  includeGatePass: boolean;
};

const formatClassNameByCode: Record<SalePrintFormatCode, string> = {
  [SalePrintFormatCodes.thermal]: styles.thermal,
  [SalePrintFormatCodes.a4]: styles.a4,
  [SalePrintFormatCodes.a5]: styles.a5,
};

function productNameFor(line: SaleInvoiceLineResponse, languageCode: SalePrintLanguageCode): string {
  return languageCode === SalePrintLanguageCodes.urdu && line.productNameUrdu ? line.productNameUrdu : line.productName;
}

// The printed sale, return or exchange half, and the gate pass (docx 5.1: "Print Gate Pass", Paper: Thermal / A4 / A5, Language: English / Urdu Print).
// It is invisible on screen and appears when the browser prints. Urdu prints right to left; numbers stay left to right inside the text.
export function SaleDocumentPrint({
  businessHeader,
  invoice,
  options,
  logoObjectUrl = null,
  copyCount = 1,
}: {
  businessHeader: SaleBusinessHeaderResponse;
  invoice: SaleInvoiceResponse;
  options: SalePrintOptions;
  logoObjectUrl?: string | null;
  copyCount?: number;
}) {
  const copies = Math.max(1, Math.min(copyCount, 5));
  return (
    <div data-testid="sale-document-print" data-print-format={options.formatCode} data-print-language={options.languageCode}>
      <PrintPageRule formatCode={options.formatCode} />
      {Array.from({ length: copies }, (_, copyIndex) => (
        <SaleDocumentSheet key={copyIndex} businessHeader={businessHeader} invoice={invoice} options={options} logoObjectUrl={logoObjectUrl} />
      ))}
      {options.includeGatePass && <GatePassSheet businessHeader={businessHeader} invoice={invoice} options={options} />}
    </div>
  );
}

// The one receipt of an exchange: the items brought back, the items taken, and the difference the customer pays. The two documents behind it (the
// return and the sale) are printed together, under one header and one set of totals.
export function ExchangeDocumentPrint({
  businessHeader,
  returnInvoice,
  saleInvoice,
  options,
  logoObjectUrl = null,
}: {
  businessHeader: SaleBusinessHeaderResponse;
  returnInvoice: SaleInvoiceResponse;
  saleInvoice: SaleInvoiceResponse;
  options: SalePrintOptions;
  logoObjectUrl?: string | null;
}) {
  const languageCode = options.languageCode;
  const label = (key: SalePrintLabelKey) => getSalePrintLabel(languageCode, key);
  const amount = (value: number) => formatWholeRupees(value, { withSymbol: false });
  // A return is booked with negative figures; on paper they stand under "Returned items" as ordinary amounts.
  const returnedLines = returnInvoice.lines.map((line) => ({ ...line, quantity: Math.abs(line.quantity), netAmount: Math.abs(line.netAmount), listPrice: line.unitPrice }));
  const returnAmount = Math.abs(returnInvoice.netAmount);
  const originalInvoiceNumbers = [...new Set([returnInvoice.originalInvoiceNumber, ...returnInvoice.lines.map((line) => line.originalInvoiceNumber)])]
    .filter((invoiceNumber) => invoiceNumber !== null);

  return (
    <div data-testid="sale-document-print" data-print-format={options.formatCode} data-print-language={languageCode}>
      <PrintPageRule formatCode={options.formatCode} />
      <section className={sheetClassName(options)} data-testid="sale-document-sheet">
        <BusinessHeader businessHeader={businessHeader} options={options} logoObjectUrl={logoObjectUrl} />
        <div className={styles.documentTitle}>{label("exchangeInvoice")}</div>

        <table className={styles.facts}>
          <tbody>
            <Fact languageCode={languageCode} labelKey="invoiceNumber" value={String(saleInvoice.invoiceNumber)} />
            <Fact languageCode={languageCode} labelKey="returnNumber" value={String(returnInvoice.invoiceNumber)} />
            <Fact languageCode={languageCode} labelKey="dailyBillNumber" value={saleInvoice.dailyBillNumber ? String(saleInvoice.dailyBillNumber) : null} />
            <Fact languageCode={languageCode} labelKey="date" value={saleInvoice.saleDate} />
            <Fact languageCode={languageCode} labelKey="customer" value={customerDisplayName(saleInvoice)} />
            <Fact languageCode={languageCode} labelKey="salesman" value={saleInvoice.salesmanName} />
            <Fact languageCode={languageCode} labelKey="originalInvoice" value={originalInvoiceNumbers.join(", ")} />
          </tbody>
        </table>

        <p className={styles.sectionTitle}>{label("returnedItems")}</p>
        <InvoiceLines lines={returnedLines} options={options} />
        <p className={styles.sectionTitle}>{label("newItems")}</p>
        <InvoiceLines lines={saleInvoice.lines} options={options} />

        <table className={styles.totals}>
          <tbody>
            {saleInvoice.shoppingBagCount > 0 && <TotalRow label={label("shoppingBags")} value={formatQuantity(saleInvoice.shoppingBagCount)} />}
            {saleInvoice.discountAmount > 0 && <TotalRow label={label("discount")} value={amount(saleInvoice.discountAmount)} />}
            <TotalRow label={label("newItemsAmount")} value={amount(saleInvoice.netAmount)} />
            <TotalRow label={label("returnAmount")} value={amount(returnAmount)} />
            <tr className={styles.netBillRow}>
              <td>{label("difference")}</td>
              <td className={styles.totalAmount}>{amount(saleInvoice.netAmount - returnAmount)}</td>
            </tr>
            <TotalRow label={label("paid")} value={amount(saleInvoice.paidAmount)} />
            {saleInvoice.cashReturnedAmount > 0 && <TotalRow label={label("cashReturned")} value={amount(saleInvoice.cashReturnedAmount)} />}
          </tbody>
        </table>

        {saleInvoice.description && <p className={styles.footerNote}>{saleInvoice.description}</p>}
        <p className={styles.footerNote}>{businessHeader.invoiceText ?? label("thankYou")}</p>
      </section>
    </div>
  );
}

function sheetClassName(options: SalePrintOptions): string {
  return cn(
    styles.sheet,
    formatClassNameByCode[options.formatCode],
    options.languageCode === SalePrintLanguageCodes.urdu ? styles.rightToLeft : styles.leftToRight,
  );
}

function BusinessHeader({
  businessHeader,
  options,
  logoObjectUrl,
}: {
  businessHeader: SaleBusinessHeaderResponse;
  options: SalePrintOptions;
  logoObjectUrl: string | null;
}) {
  const isUrdu = options.languageCode === SalePrintLanguageCodes.urdu;
  const businessName = isUrdu && businessHeader.businessNameUrdu ? businessHeader.businessNameUrdu : businessHeader.businessName;
  const address = isUrdu && businessHeader.addressUrdu ? businessHeader.addressUrdu : businessHeader.addressEnglish;
  const phones = [businessHeader.phoneNumber, businessHeader.mobileNumber].filter(Boolean).join(" / ");
  return (
    <div className={styles.businessHeader}>
      {logoObjectUrl && (
        // A receipt logo is a runtime picture behind a sign-in, so it cannot go through next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoObjectUrl} alt="" className={styles.logo} />
      )}
      <p className={styles.businessName}>{businessName}</p>
      <p className={styles.businessLine}>{businessHeader.storeName}</p>
      {address && <p className={styles.businessLine}>{address}</p>}
      {phones && (
        <p className={styles.businessLine}>
          {getSalePrintLabel(options.languageCode, "phone")}: <span dir="ltr">{phones}</span>
        </p>
      )}
    </div>
  );
}

function Fact({ languageCode, labelKey, value }: { languageCode: SalePrintLanguageCode; labelKey: SalePrintLabelKey; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <tr>
      <td className={styles.factLabel}>{getSalePrintLabel(languageCode, labelKey)}</td>
      <td>{value}</td>
    </tr>
  );
}

function customerDisplayName(invoice: SaleInvoiceResponse): string | null {
  const walkIn = [invoice.walkInCustomerName, invoice.walkInCustomerMobile].filter(Boolean).join(" ");
  return invoice.customerName && invoice.customerName !== "Cash Sale" ? invoice.customerName : walkIn || invoice.customerName;
}

function SaleDocumentSheet({
  businessHeader,
  invoice,
  options,
  logoObjectUrl,
}: {
  businessHeader: SaleBusinessHeaderResponse;
  invoice: SaleInvoiceResponse;
  options: SalePrintOptions;
  logoObjectUrl: string | null;
}) {
  const languageCode = options.languageCode;
  const label = (key: SalePrintLabelKey) => getSalePrintLabel(languageCode, key);
  const isPartOfExchange = invoice.relatedInvoiceId !== null;
  const totalQuantity = invoice.lines.reduce((sum, line) => sum + line.quantity, 0);
  const isVoid = invoice.statusCode === SaleInvoiceStatusCodes.void;

  return (
    <section className={sheetClassName(options)} data-testid="sale-document-sheet">
      <BusinessHeader businessHeader={businessHeader} options={options} logoObjectUrl={logoObjectUrl} />
      <div className={styles.documentTitle}>{label(getInvoiceTitleLabelKey(invoice.documentTypeCode, isPartOfExchange))}</div>
      {isVoid && <div className={styles.voidStamp}>{label("voided")}</div>}

      <table className={styles.facts}>
        <tbody>
          <Fact languageCode={languageCode} labelKey="invoiceNumber" value={String(invoice.invoiceNumber)} />
          <Fact languageCode={languageCode} labelKey="dailyBillNumber" value={invoice.dailyBillNumber ? String(invoice.dailyBillNumber) : null} />
          <Fact languageCode={languageCode} labelKey="date" value={invoice.saleDate} />
          <Fact languageCode={languageCode} labelKey="customer" value={customerDisplayName(invoice)} />
          <Fact languageCode={languageCode} labelKey="salesman" value={invoice.salesmanName} />
          <Fact languageCode={languageCode} labelKey="originalInvoice" value={invoice.originalInvoiceNumber ? String(invoice.originalInvoiceNumber) : null} />
        </tbody>
      </table>

      <InvoiceLines lines={invoice.lines} options={options} />

      <table className={styles.totals}>
        <tbody>
          <TotalRow label={label("totalQuantity")} value={formatQuantity(totalQuantity)} />
          {invoice.shoppingBagCount > 0 && <TotalRow label={label("shoppingBags")} value={formatQuantity(invoice.shoppingBagCount)} />}
          <TotalRow label={label("grossBill")} value={formatWholeRupees(invoice.grossAmount, { withSymbol: false })} />
          <TotalRow label={label("discount")} value={formatWholeRupees(invoice.discountAmount, { withSymbol: false })} />
          <tr className={styles.netBillRow}>
            <td>{label("netBill")}</td>
            <td className={styles.totalAmount}>{formatWholeRupees(invoice.netAmount, { withSymbol: false })}</td>
          </tr>
          {invoice.documentTypeCode === "SALE" && (
            <>
              <TotalRow label={label("paid")} value={formatWholeRupees(invoice.paidAmount, { withSymbol: false })} />
              {invoice.cashReturnedAmount > 0 && <TotalRow label={label("cashReturned")} value={formatWholeRupees(invoice.cashReturnedAmount, { withSymbol: false })} />}
            </>
          )}
        </tbody>
      </table>

      {invoice.description && <p className={styles.footerNote}>{invoice.description}</p>}
      <p className={styles.footerNote}>{businessHeader.invoiceText ?? label("thankYou")}</p>
    </section>
  );
}

// A sold line is printed at its original price, so the discount comes off only in the totals. A returned line keeps the price that was paid for it.
function printedPriceOf(line: SaleInvoiceLineResponse): { unitPrice: number; amount: number } {
  const isSold = line.quantity > 0 && line.listPrice > line.unitPrice;
  if (!isSold) return { unitPrice: line.unitPrice, amount: line.netAmount };
  return { unitPrice: line.listPrice, amount: line.listPrice * line.quantity };
}

// The items of a sheet: two rows each on the narrow thermal roll, a table on A4 and A5.
function InvoiceLines({ lines, options }: { lines: readonly SaleInvoiceLineResponse[]; options: SalePrintOptions }) {
  const languageCode = options.languageCode;
  const label = (key: SalePrintLabelKey) => getSalePrintLabel(languageCode, key);
  if (options.formatCode === SalePrintFormatCodes.thermal) {
    return (
      <div>
        {lines.map((line) => (
          <div key={line.lineId} className={styles.thermalLine}>
            <div className={styles.thermalLineName}>
              {productNameFor(line, languageCode)} ({line.sizeCode})
            </div>
            <div className={styles.thermalLineAmounts}>
              <span dir="ltr">
                {formatQuantity(line.quantity)} × {formatWholeRupees(printedPriceOf(line).unitPrice, { withSymbol: false })}
              </span>
              <span dir="ltr">{formatWholeRupees(printedPriceOf(line).amount, { withSymbol: false })}</span>
            </div>
            {line.promotionName && (
              <div>
                {label("offer")}: {line.promotionName} (<span dir="ltr">{formatQuantity(Math.round(line.discountPercent * 10) / 10)}%</span>)
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }
  return (
    <table className={styles.linesTable}>
      <thead>
        <tr>
          <th>{label("code")}</th>
          <th>{label("product")}</th>
          <th>{label("size")}</th>
          <th className={styles.numberCell}>{label("quantity")}</th>
          <th className={styles.numberCell}>{label("price")}</th>
          <th className={styles.numberCell}>{label("discountPercent")}</th>
          <th className={styles.numberCell}>{label("discountPerUnit")}</th>
          <th className={styles.numberCell}>{label("lineTotal")}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.lineId}>
            <td>{line.productCode}</td>
            <td>
              {productNameFor(line, languageCode)}
              {line.promotionName && (
                <div>
                  {label("offer")}: {line.promotionName}
                </div>
              )}
            </td>
            <td>{line.sizeCode}</td>
            <td className={styles.numberCell}>{formatQuantity(line.quantity)}</td>
            <td className={styles.numberCell}>{formatWholeRupees(line.listPrice, { withSymbol: false })}</td>
            <td className={styles.numberCell}>{formatQuantity(line.discountPercent)}</td>
            <td className={styles.numberCell}>{formatWholeRupees(line.discountPerUnit, { withSymbol: false })}</td>
            <td className={styles.numberCell}>{formatWholeRupees(printedPriceOf(line).amount, { withSymbol: false })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <tr>
      <td>{label}</td>
      <td className={styles.totalAmount}>{value}</td>
    </tr>
  );
}

// The slip the guard at the door checks against the goods: what leaves the shop, with no prices.
function GatePassSheet({ businessHeader, invoice, options }: { businessHeader: SaleBusinessHeaderResponse; invoice: SaleInvoiceResponse; options: SalePrintOptions }) {
  const languageCode = options.languageCode;
  const label = (key: SalePrintLabelKey) => getSalePrintLabel(languageCode, key);
  return (
    <section className={sheetClassName(options)} data-testid="gate-pass-sheet">
      <BusinessHeader businessHeader={businessHeader} options={options} logoObjectUrl={null} />
      <div className={styles.documentTitle}>{label("gatePass")}</div>
      <table className={styles.facts}>
        <tbody>
          <Fact languageCode={languageCode} labelKey="invoiceNumber" value={String(invoice.invoiceNumber)} />
          <Fact languageCode={languageCode} labelKey="date" value={invoice.saleDate} />
          <Fact languageCode={languageCode} labelKey="customer" value={customerDisplayName(invoice)} />
        </tbody>
      </table>
      <table className={styles.linesTable}>
        <thead>
          <tr>
            <th>{label("product")}</th>
            <th>{label("size")}</th>
            <th className={styles.numberCell}>{label("quantity")}</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => (
            <tr key={line.lineId}>
              <td>{productNameFor(line, languageCode)}</td>
              <td>{line.sizeCode}</td>
              <td className={styles.numberCell}>{formatQuantity(line.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.signatureRow}>
        <div className={styles.signatureBox}>{label("authorisedBy")}</div>
        <div className={styles.signatureBox}>{label("receivedBy")}</div>
      </div>
    </section>
  );
}
