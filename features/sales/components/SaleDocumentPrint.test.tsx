import { render, screen, within } from "@testing-library/react";
import { Activity } from "react";
import { describe, expect, it } from "vitest";
import { getInvoiceTitleLabelKey, getSalePrintLabel } from "../logic/salePrintLabels";
import type { SaleBusinessHeaderResponse, SaleInvoiceResponse } from "../types/saleTypes";
import { ExchangeDocumentPrint, SaleDocumentPrint } from "./SaleDocumentPrint";

const header: SaleBusinessHeaderResponse = {
  businessName: "Demo Footwear",
  businessNameUrdu: "ڈیمو فٹ ویئر",
  storeName: "Main Store",
  phoneNumber: "042-111",
  mobileNumber: null,
  email: null,
  addressEnglish: "Mall Road",
  addressUrdu: "مال روڈ",
  invoiceText: null,
  hasLogo: false,
};

const invoice: SaleInvoiceResponse = {
  id: "invoice-1",
  storeId: "store-1",
  storeName: "Main Store",
  documentTypeCode: "SALE",
  invoiceNumber: 12,
  dailyBillNumber: 3,
  saleDate: "2026-11-20",
  occurredAt: "2026-11-20T10:00:00Z",
  customerId: null,
  customerName: "Cash Sale",
  walkInCustomerName: "Ali",
  walkInCustomerMobile: "0300-1",
  salesmanStaffId: null,
  salesmanName: "Bilal",
  posTerminalLabel: null,
  description: "Thank you note",
  grossAmount: 2000,
  discountAmount: 200,
  taxAmount: 0,
  netAmount: 1800,
  paidAmount: 2000,
  cashReturnedAmount: 200,
  statusCode: "POSTED",
  voidReason: null,
  voidedAt: null,
  voidedByName: null,
  createdByName: null,
  originalInvoiceId: null,
  originalInvoiceNumber: null,
  relatedInvoiceId: null,
  relatedInvoiceNumber: null,
  replacesInvoiceId: null,
  replacesInvoiceNumber: null,
  rowVersion: 1,
  shoppingBagCount: 0,
  lines: [
    {
      lineId: "line-1",
      lineNumber: 1,
      variantId: "variant-1",
      productId: "product-1",
      productCode: "P-1",
      productName: "Gents Sandal",
      productNameUrdu: "مردانہ سینڈل",
      unitName: "Pair",
      sizeCode: "42",
      barcode: "8901",
      quantity: 2,
      listPrice: 1000,
      unitPrice: 900,
      discountPerUnit: 100,
      discountPercent: 10,
      discountAmount: 200,
      netAmount: 1800,
      discountSourceCode: "MANUAL",
      originalLineId: null,
      originalInvoiceNumber: null,
      returnReason: null,
      itemConditionCode: null,
    },
  ],
  payments: [],
};

function renderPrint(options: Partial<{ formatCode: "THERMAL" | "A4" | "A5"; languageCode: "en" | "ur"; includeGatePass: boolean }> = {}, document: SaleInvoiceResponse = invoice) {
  return render(
    <SaleDocumentPrint
      businessHeader={header}
      invoice={document}
      options={{ formatCode: "THERMAL", languageCode: "en", includeGatePass: false, ...options }}
    />,
  );
}

describe("printed sale document", () => {
  it("prints a thermal receipt with the business header, lines and totals", () => {
    renderPrint({ formatCode: "THERMAL" });
    const root = screen.getByTestId("sale-document-print");
    expect(root).toHaveAttribute("data-print-format", "THERMAL");
    expect(root.querySelector("style")?.textContent).toBe("@page { margin: 0; }");
    const sheet = screen.getByTestId("sale-document-sheet");
    expect(sheet).toHaveTextContent("Demo Footwear");
    expect(sheet).toHaveTextContent("Sale Invoice");
    expect(sheet).toHaveTextContent("Gents Sandal (42)");
    expect(sheet).toHaveTextContent("2 × 1,000");
    expect(sheet).toHaveTextContent("Net Bill");
    expect(sheet).toHaveTextContent("1,800");
    expect(sheet).toHaveTextContent("Cash Return");
  });

  it("prints A4 and A5 as a table with the nine columns of the invoice grid", () => {
    for (const [formatCode, pageSize] of [["A4", "A4"], ["A5", "A5"]] as const) {
      const { unmount } = renderPrint({ formatCode });
      expect(screen.getByTestId("sale-document-print").querySelector("style")?.textContent).toContain(`size: ${pageSize}`);
      const headers = within(screen.getByTestId("sale-document-sheet")).getAllByRole("columnheader").map((cell) => cell.textContent);
      expect(headers).toEqual(["Code", "Product", "Size", "Qty", "Price", "Dis %", "Disc/Unit", "Total"]);
      unmount();
    }
  });

  it("lists the free shopping bags of a sale, and nothing when there are none", () => {
    const { unmount } = renderPrint({ formatCode: "THERMAL" });
    expect(screen.queryByText("Shopping bags")).not.toBeInTheDocument();
    unmount();

    renderPrint({ formatCode: "THERMAL" }, { ...invoice, shoppingBagCount: 3 });
    expect(screen.getByText("Shopping bags").closest("tr")).toHaveTextContent("3");
  });

  it("prints Urdu right to left with Urdu names and labels", () => {
    renderPrint({ languageCode: "ur", formatCode: "A4" });
    const sheet = screen.getByTestId("sale-document-sheet");
    expect(sheet.className).toMatch(/rightToLeft/);
    expect(sheet).toHaveTextContent("ڈیمو فٹ ویئر");
    expect(sheet).toHaveTextContent("مردانہ سینڈل");
    expect(sheet).toHaveTextContent(getSalePrintLabel("ur", "saleInvoice"));
    expect(screen.getByTestId("sale-document-print")).toHaveAttribute("data-print-language", "ur");
  });

  it("prints English left to right", () => {
    renderPrint({ languageCode: "en" });
    expect(screen.getByTestId("sale-document-sheet").className).toMatch(/leftToRight/);
  });

  it("adds a gate pass without prices when asked", () => {
    renderPrint({ includeGatePass: true });
    const gatePass = screen.getByTestId("gate-pass-sheet");
    expect(gatePass).toHaveTextContent("Gate Pass");
    expect(gatePass).toHaveTextContent("Gents Sandal");
    expect(gatePass).not.toHaveTextContent("1,800");
    expect(gatePass).toHaveTextContent("Authorised by");
  });

  it("prints no gate pass by default", () => {
    renderPrint();
    expect(screen.queryByTestId("gate-pass-sheet")).not.toBeInTheDocument();
  });

  it("prints one sheet per receipt copy", () => {
    render(<SaleDocumentPrint businessHeader={header} invoice={invoice} options={{ formatCode: "THERMAL", languageCode: "en", includeGatePass: false }} copyCount={2} />);
    expect(screen.getAllByTestId("sale-document-sheet")).toHaveLength(2);
  });

  it("stamps a voided invoice", () => {
    renderPrint({}, { ...invoice, statusCode: "VOID" });
    expect(screen.getByTestId("sale-document-sheet")).toHaveTextContent("VOID");
  });

  it("titles a return and the halves of an exchange", () => {
    expect(getInvoiceTitleLabelKey("RETURN", false)).toBe("returnInvoice");
    expect(getInvoiceTitleLabelKey("RETURN", true)).toBe("exchangeReturn");
    expect(getInvoiceTitleLabelKey("SALE", true)).toBe("exchangeSale");
    renderPrint({}, { ...invoice, documentTypeCode: "RETURN", originalInvoiceNumber: 7, netAmount: -1800 });
    const sheet = screen.getByTestId("sale-document-sheet");
    expect(sheet).toHaveTextContent("Sale Return");
    expect(sheet).toHaveTextContent("Original invoice");
    expect(sheet).not.toHaveTextContent("Paid");
  });
});

describe("printed exchange receipt", () => {
  const sandalLine = invoice.lines[0];
  const returnInvoice: SaleInvoiceResponse = {
    ...invoice, id: "return-1", documentTypeCode: "RETURN", invoiceNumber: 4, originalInvoiceNumber: 7, netAmount: -1800, paidAmount: 0, cashReturnedAmount: 0, relatedInvoiceId: "sale-1",
    lines: [{ ...sandalLine, lineId: "returned-line", quantity: -2, netAmount: -1800, originalInvoiceNumber: 7 }],
  };
  const saleInvoice: SaleInvoiceResponse = {
    ...invoice, id: "sale-1", invoiceNumber: 13, netAmount: 2500, discountAmount: 0, paidAmount: 1000, cashReturnedAmount: 300, relatedInvoiceId: "return-1",
    lines: [{ ...sandalLine, lineId: "new-line", productName: "Gents Loafer", quantity: 1, unitPrice: 2500, netAmount: 2500 }],
  };
  const renderExchange = (formatCode: "THERMAL" | "A4") =>
    render(<ExchangeDocumentPrint businessHeader={header} returnInvoice={returnInvoice} saleInvoice={saleInvoice} options={{ formatCode, languageCode: "en", includeGatePass: false }} />);
  const row = (label: string) => within(screen.getByTestId("sale-document-sheet")).getByText(label).closest("tr");

  it("is one receipt with both numbers, the returned and the new items, and the difference to pay", () => {
    renderExchange("THERMAL");

    expect(screen.getAllByTestId("sale-document-sheet")).toHaveLength(1);
    const sheet = screen.getByTestId("sale-document-sheet");
    expect(sheet).toHaveTextContent("Exchange Invoice");
    expect(row("Invoice #")).toHaveTextContent("13");
    expect(row("Return #")).toHaveTextContent("4");
    expect(row("Original invoice")).toHaveTextContent("7");
    expect(sheet).toHaveTextContent("Returned items");
    expect(sheet).toHaveTextContent("Gents Sandal (42)");
    expect(sheet).toHaveTextContent("2 × 900");
    expect(sheet).toHaveTextContent("New items");
    expect(sheet).toHaveTextContent("Gents Loafer (42)");
    expect(row("New Items Amount")).toHaveTextContent("2,500");
    expect(row("Return Amount")).toHaveTextContent("1,800");
    expect(row("Difference")).toHaveTextContent("700");
    expect(row("Paid")).toHaveTextContent("1,000");
    expect(row("Cash Return")).toHaveTextContent("300");
    expect(sheet).not.toHaveTextContent("-1,800");
  });

  it("prints A4 with a table of the returned items and one of the new items", () => {
    renderExchange("A4");

    expect(within(screen.getByTestId("sale-document-sheet")).getAllByRole("columnheader", { name: "Product", hidden: true })).toHaveLength(2);
  });
});

describe("the paper of a receipt", () => {
  const options = { formatCode: "THERMAL", languageCode: "en", includeGatePass: false } as const;
  const pageRule = () => screen.getByTestId("sale-document-print").querySelector("style")?.textContent;

  it("asks for no page size, so the printer's paper is used, and for no margin, so the browser prints no header or footer", () => {
    render(<SaleDocumentPrint businessHeader={header} invoice={invoice} options={options} />);

    expect(pageRule()).toBe("@page { margin: 0; }");
  });

  it("is withdrawn while its page is hidden, so it cannot size the paper of another page", () => {
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <SaleDocumentPrint businessHeader={header} invoice={invoice} options={options} />
      </Activity>
    );
    const view = render(page("visible"));

    view.rerender(page("hidden"));
    expect(pageRule()).toBe("");
    view.rerender(page("visible"));
    expect(pageRule()).toBe("@page { margin: 0; }");
  });
});

describe("the promotion on a printed line", () => {
  const discounted: SaleInvoiceResponse = { ...invoice, lines: [{ ...invoice.lines[0], discountSourceCode: "RULE", promotionName: "New Opening Sale" }] };

  it("is named on the thermal receipt and on A4", () => {
    for (const formatCode of ["THERMAL", "A4"] as const) {
      const { unmount } = renderPrint({ formatCode }, discounted);
      expect(screen.getByTestId("sale-document-sheet")).toHaveTextContent("Offer: New Opening Sale");
      if (formatCode === "THERMAL") expect(screen.getByTestId("sale-document-sheet")).toHaveTextContent("New Opening Sale (10%)");
      unmount();
    }
  });

  it("is left out when no promotion gave the discount", () => {
    renderPrint();
    expect(screen.getByTestId("sale-document-sheet")).not.toHaveTextContent("Offer:");
  });
});
