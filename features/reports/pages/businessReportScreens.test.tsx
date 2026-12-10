import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readTransferHandover } from "@/features/inventory/logic/transferHandover";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { openFilters } from "@/tests/support/filters";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { CurrentSessionResponse } from "@/lib/types/session";
import type { DeadStockResponse, SalesByGroupResponse, SalesSummaryResponse, StockPositionResponse } from "../types/businessReportTypes";
import { DeadStockPage } from "./DeadStockPage";
import { CutSizePage } from "./CutSizePage";
import { StockAgingPage } from "./StockAgingPage";
import { SalesReportPage } from "./SalesReportPage";
import { StockPositionPage } from "./StockPositionPage";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }), usePathname: () => "/reports/sales-summary" }));

const store = { id: TEST_STORE_ID, code: "MAIN", name: "Main Store", isActive: true };
const otherStoreId = "0197c3a0-4444-7000-8000-000000000004";
const otherStore = { id: otherStoreId, code: "ANNEX", name: "Annex Store", isActive: true };

function sessionWith(...permissionCodes: string[]): CurrentSessionResponse {
  return buildCompanyUserSession({ grantedPermissionCodes: permissionCodes, hasAccessToAllStores: true });
}

async function openScreen(session: CurrentSessionResponse, answer: (path: string) => unknown, screen_: React.ReactElement) {
  const handler = (request: RecordedRequest) => {
    const path = request.url.replace("/api/v1", "");
    if (path.startsWith("/stores")) return { body: [store, otherStore] };
    if (path.startsWith("/business-reports/sales-filter-options")) return { body: { vendors: [], categories: [], genders: [], seasons: [], salesmen: [] } };
    return { body: answer(path) ?? [] };
  };
  await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : handler(request))));
  const requests = installFetchMock(handler);
  render(screen_);
  return requests;
}

async function showReport(user: ReturnType<typeof userEvent.setup>) {
  await openFilters(user);
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("option", { name: "Annex Store" });
  await user.click(within(dialog).getByRole("button", { name: /^(Show|Show report)$/ }));
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sales report: summary tab", () => {
  const report: SalesSummaryResponse = {
    groupByCode: "DAY",
    storeId: null,
    rows: [
      { periodStart: "2026-11-01", storeId: TEST_STORE_ID, storeName: "Main Store", invoiceCount: 2, grossAmount: 3_000, discountAmount: 200, returnAmount: 0, netSalesAmount: 2_800, costAmount: 1_400 },
      { periodStart: "2026-11-01", storeId: otherStoreId, storeName: "Annex Store", invoiceCount: 1, grossAmount: 1_000, discountAmount: 0, returnAmount: 100, netSalesAmount: 900, costAmount: 500 },
      { periodStart: "2026-11-02", storeId: TEST_STORE_ID, storeName: "Main Store", invoiceCount: 1, grossAmount: 500, discountAmount: 0, returnAmount: 0, netSalesAmount: 500, costAmount: 250 },
    ],
  };

  it("shows the totals, the profit and a store column with a chart over the periods, and asks for the grouping chosen", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.SALE_REPORT.VIEW),
      (path) => (path.startsWith("/business-reports/sales-summary") ? report : undefined),
      <SalesReportPage />,
    );

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "Annex Store" });
    await user.click(within(dialog).getByRole("button", { name: "Show" }));
    await user.selectOptions(await screen.findByLabelText("Group by"), "WEEK");

    await waitFor(() => expect(requests.some((request) => request.url.includes("/business-reports/sales-summary") && request.url.includes("groupBy=WEEK"))).toBe(true));
    // net 2,800 + 900 + 500; cost 2,150; profit 2,150
    expect(await screen.findByText("Rs 4,200", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Rs 2,050", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Store" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Net sales and profit" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Net sales by store" })).toBeInTheDocument();
    expect(screen.getByText("Totals")).toBeInTheDocument();
  });

  it("shows no store column or store chart for one store", async () => {
    const user = userEvent.setup();
    await openScreen(
      sessionWith(PermissionCodes.REPORTS.SALE_REPORT.VIEW),
      (path) => (path.startsWith("/business-reports/sales-summary") ? { ...report, storeId: TEST_STORE_ID, rows: [report.rows[0]] } : undefined),
      <SalesReportPage />,
    );

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "Annex Store" });
    await user.selectOptions(within(dialog).getByLabelText("Store"), TEST_STORE_ID);
    await user.click(within(dialog).getByRole("button", { name: "Show" }));

    expect(await screen.findByRole("img", { name: "Chart: Net sales and profit" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Store" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Chart: Net sales by store" })).not.toBeInTheDocument();
  });

  it("offers Print and Export only with their permissions", async () => {
    const user = userEvent.setup();
    await openScreen(
      sessionWith(PermissionCodes.REPORTS.SALE_REPORT.VIEW, PermissionCodes.REPORTS.SALE_REPORT.PRINT),
      (path) => (path.startsWith("/business-reports/sales-summary") ? report : undefined),
      <SalesReportPage />,
    );

    await showReport(user);

    expect(await screen.findByRole("button", { name: "Print" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument();
  });
});

describe("sales report: grouped tabs", () => {
  const report: SalesByGroupResponse = {
    dimensionCode: "PRODUCT",
    isTruncated: true,
    rows: [
      { groupKey: "p1", groupCode: "SND-1", groupName: "Gents Sandal", storeId: TEST_STORE_ID, storeName: "Main Store", quantitySold: 5, quantityReturned: 1, netSalesAmount: 4_000, costAmount: 2_000 },
      { groupKey: "p2", groupCode: "SHO-2", groupName: "Kids Shoe", storeId: otherStoreId, storeName: "Annex Store", quantitySold: 2, quantityReturned: 0, netSalesAmount: 1_000, costAmount: 700 },
    ],
    topGroups: [{ groupKey: "p1", groupName: "Gents Sandal", netQuantity: 4, netSalesAmount: 4_000, costAmount: 2_000 }],
  };

  it("keeps the filters when the tab changes and asks for the tab's grouping", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.SALE_REPORT.VIEW),
      (path) => (path.startsWith("/business-reports/sales-by-group") ? report : undefined),
      <SalesReportPage />,
    );

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "Annex Store" });
    await user.type(within(dialog).getByLabelText("Product name or code"), "sandal");
    await user.click(within(dialog).getByRole("button", { name: "Show" }));
    await user.click(screen.getByRole("tab", { name: "Product" }));

    expect(await screen.findByRole("img", { name: "Chart: Top 10 by net sales: Product" })).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(within(rows[2]).getByText("Gents Sandal")).toBeInTheDocument();
    expect(within(rows[2]).getByText("50%")).toBeInTheDocument();
    expect(screen.getByText(/Only the first 5000 rows are shown/)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Vendor" }));
    await waitFor(() => expect(requests.some((request) => request.url.includes("dimension=VENDOR") && request.url.includes("product=sandal"))).toBe(true));
  });
});

describe("dead stock screen", () => {
  const report: DeadStockResponse = {
    storeId: null,
    minimumQuantitySold: 3,
    isTruncated: false,
    rows: [
      { productId: "p1", productCode: "OLD-1", productName: "Old Slipper", storeId: TEST_STORE_ID, storeName: "Main Store", piecesInStock: 4, piecesSold: 0, lastSoldOn: null, costValueAmount: 1_200, saleValueAmount: 2_000 },
      { productId: "p2", productCode: "KID-2", productName: "Kids Shoe", storeId: otherStoreId, storeName: "Annex Store", piecesInStock: 5, piecesSold: 1, lastSoldOn: "2026-10-05", costValueAmount: 2_500, saleValueAmount: 4_000 },
    ],
  };

  it("asks for the minimum quantity sold, lists the dead products with the day they last sold and the money tied up", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.DEAD_STOCK_REPORT.VIEW),
      (path) => (path.startsWith("/business-reports/dead-stock") ? report : undefined),
      <DeadStockPage />,
    );

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "Annex Store" });
    const minimum = within(dialog).getByLabelText("Minimum quantity sold");
    await user.clear(minimum);
    await user.type(minimum, "3");
    await user.click(within(dialog).getByRole("button", { name: /^(Show|Show report)$/ }));

    const rows = await screen.findAllByRole("row");
    expect(within(rows[2]).getByText("Old Slipper")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Never sold")).toBeInTheDocument();
    expect(within(rows[3]).getByText("Kids Shoe")).toBeInTheDocument();
    expect(within(rows[3]).getByText("Annex Store")).toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/business-reports/dead-stock") && request.url.includes("minimumQuantitySold=3"))).toBe(true);
  });
});

describe("stock position: stock transfer", () => {
  const line = { groupName: "Men Canvas", costValueAmount: 1_500, saleValueAmount: 2_000, colorName: "Tan" };
  const report: StockPositionResponse = {
    groupByCode: "DETAIL",
    storeId: null,
    isTruncated: false,
    rows: [
      { ...line, groupKey: "v5", storeId: TEST_STORE_ID, storeName: "Main Store", pieceCount: 3, sizeCode: "5", barcode: "7S5" },
      { ...line, groupKey: "v6", storeId: otherStoreId, storeName: "Annex Store", pieceCount: 4, sizeCode: "6", barcode: "7S6" },
    ],
  };

  it("opens the transfer screen with the item of the row whose button is pressed", async () => {
    const user = userEvent.setup();
    const codes = PermissionCodes;
    await openScreen(
      sessionWith(codes.REPORTS.STOCK_VALUE_REPORT.VIEW, codes.INVOICE.STOCK_TRANSFER_MULTI.VIEW, codes.INVOICE.STOCK_TRANSFER_MULTI.ADD, codes.RESTRICTED_OPERATIONS.STOCK.TRANSFER_CREATE),
      (path) => (path.startsWith("/business-reports/stock-position") ? report : undefined),
      <StockPositionPage />,
    );
    await showReport(user);

    const buttons = await screen.findAllByRole("button", { name: "Stock transfer" });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[0]);

    expect(push).toHaveBeenCalledWith("/inventory/stock-transfer-multi");
    expect(readTransferHandover()).toEqual({ fromStoreId: TEST_STORE_ID, items: [{ variantId: "v5", barcode: "7S5", productName: "Men Canvas", sizeCode: "5 · Tan", stockQuantity: 3 }] });
  });
});

describe("stock position screen", () => {
  const report: StockPositionResponse = {
    groupByCode: "CATEGORY",
    storeId: null,
    isTruncated: false,
    rows: [
      { groupKey: "c1", groupName: "Sandals", storeId: TEST_STORE_ID, storeName: "Main Store", pieceCount: 10, costValueAmount: 5_000, saleValueAmount: 9_000 },
      { groupKey: "c1", groupName: "Sandals", storeId: otherStoreId, storeName: "Annex Store", pieceCount: 4, costValueAmount: 2_000, saleValueAmount: 3_600 },
      { groupKey: "c2", groupName: "Shoes", storeId: TEST_STORE_ID, storeName: "Main Store", pieceCount: 6, costValueAmount: 6_000, saleValueAmount: 10_000 },
    ],
  };

  it("asks for the group chosen, shows the pieces and both values with a chart by group and by store", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.STOCK_VALUE_REPORT.VIEW),
      (path) => (path.startsWith("/business-reports/stock-position") ? report : undefined),
      <StockPositionPage />,
    );

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "Annex Store" });
    await user.selectOptions(within(dialog).getByLabelText("Group by"), "CATEGORY");
    await user.click(within(dialog).getByRole("button", { name: "Show report" }));

    await waitFor(() => expect(requests.some((request) => request.url.includes("/business-reports/stock-position") && request.url.includes("groupBy=CATEGORY"))).toBe(true));
    // 20 pieces; cost 13,000; sale price 22,600
    expect(await screen.findByText("Rs 22,600", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Rs 13,000", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Category" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Store" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Stock value by group" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Stock value by store" })).toBeInTheDocument();
  });
});

describe("cut size screen", () => {
  it("lists the broken articles with their missing sizes and charts them", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.CUT_SIZE_REPORT.VIEW),
      (path) =>
        path.startsWith("/business-reports/cut-size")
          ? { storeId: null, isTruncated: false, rows: [{ productId: "p1", productCode: "SND-1", productName: "Gents Sandal", colorName: "Black", storeId: TEST_STORE_ID, storeName: "Main Store", availableSizes: "40 (2)", missingSizes: "41, 42", missingSizeCount: 2, totalSizeCount: 3, pieceCount: 2, costValueAmount: 1_000 }] }
          : undefined,
      <CutSizePage />,
    );

    await showReport(user);

    expect(await screen.findByText("41, 42")).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Articles missing each size" })).toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("minimumMissingSizes=1"))).toBe(true);
  });
});

describe("stock aging screen", () => {
  it("splits the pieces by age and totals the money in stock older than 90 days", async () => {
    const user = userEvent.setup();
    await openScreen(
      sessionWith(PermissionCodes.REPORTS.AGING_REPORT.VIEW),
      (path) =>
        path.startsWith("/business-reports/stock-aging")
          ? { storeId: null, isTruncated: false, rows: [{ productId: "p1", productCode: "SND-1", productName: "Gents Sandal", storeId: TEST_STORE_ID, storeName: "Main Store", piecesUpTo30: 2, pieces31To60: 0, pieces61To90: 0, pieces91To180: 3, piecesOver180: 4, pieceCount: 9, oldestDays: 250, costValueAmount: 9_000, costValueOver90Amount: 7_000, sizes: "7 (4), 8 (5)" }] }
          : undefined,
      <StockAgingPage />,
    );

    await showReport(user);

    expect(await screen.findByText("250")).toBeInTheDocument();
    expect(screen.getByText("Rs 7,000", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("7", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Pieces by age" })).toBeInTheDocument();
    expect(screen.getByText("7 (4), 8 (5)")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Over 180 days" })).not.toBeInTheDocument();
  });
});
