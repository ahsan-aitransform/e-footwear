import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { openFilters } from "@/tests/support/filters";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { CurrentSessionResponse } from "@/lib/types/session";
import type { DeadStockResponse, SalesByProductResponse, SalesSummaryResponse, StockPositionResponse } from "../types/businessReportTypes";
import { DeadStockPage } from "./DeadStockPage";
import { SalesByProductPage } from "./SalesByProductPage";
import { SalesSummaryPage } from "./SalesSummaryPage";
import { StockPositionPage } from "./StockPositionPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/reports/sales-summary" }));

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

describe("sales summary screen", () => {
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
      <SalesSummaryPage />,
    );

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "Annex Store" });
    await user.selectOptions(within(dialog).getByLabelText("Group by"), "WEEK");
    await user.click(within(dialog).getByRole("button", { name: "Show" }));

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
      <SalesSummaryPage />,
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
      <SalesSummaryPage />,
    );

    await showReport(user);

    expect(await screen.findByRole("button", { name: "Print" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument();
  });
});

describe("sales by product screen", () => {
  const report: SalesByProductResponse = {
    storeId: null,
    isTruncated: true,
    rows: [
      { productId: "p1", productCode: "SND-1", productName: "Gents Sandal", storeId: TEST_STORE_ID, storeName: "Main Store", quantitySold: 5, quantityReturned: 1, netSalesAmount: 4_000, costAmount: 2_000 },
      { productId: "p2", productCode: "SHO-2", productName: "Kids Shoe", storeId: otherStoreId, storeName: "Annex Store", quantitySold: 2, quantityReturned: 0, netSalesAmount: 1_000, costAmount: 700 },
    ],
    topProducts: [
      { productId: "p1", productName: "Gents Sandal", netQuantity: 4, netSalesAmount: 4_000, costAmount: 2_000 },
      { productId: "p2", productName: "Kids Shoe", netQuantity: 2, netSalesAmount: 1_000, costAmount: 700 },
    ],
  };

  it("lists the products best seller first with their margin, ranks the top ones in a chart and warns when the list is cut", async () => {
    const user = userEvent.setup();
    await openScreen(
      sessionWith(PermissionCodes.REPORTS.PRODUCT_PERFORMANCE_BY_STORE_REPORT.VIEW),
      (path) => (path.startsWith("/business-reports/sales-by-product") ? report : undefined),
      <SalesByProductPage />,
    );

    await showReport(user);

    const rows = await screen.findAllByRole("row");
    expect(within(rows[1]).getByText("Gents Sandal")).toBeInTheDocument();
    expect(within(rows[1]).getByText("50%")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Main Store")).toBeInTheDocument();
    expect(within(rows[2]).getByText("30%")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart: Top 10 products by net sales" })).toBeInTheDocument();
    expect(screen.getByText(/Only the first 5000 rows are shown/)).toBeInTheDocument();
  });
});

describe("dead stock screen", () => {
  const report: DeadStockResponse = {
    storeId: null,
    minimumQuantitySold: 3,
    isTruncated: false,
    rows: [
      { productId: "p1", productCode: "OLD-1", productName: "Old Slipper", storeId: TEST_STORE_ID, storeName: "Main Store", piecesInStock: 4, piecesSold: 0, lastSoldOn: null, costValueAmount: 1_200 },
      { productId: "p2", productCode: "KID-2", productName: "Kids Shoe", storeId: otherStoreId, storeName: "Annex Store", piecesInStock: 5, piecesSold: 1, lastSoldOn: "2026-10-05", costValueAmount: 2_500 },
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
    expect(within(rows[1]).getByText("Old Slipper")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Never sold")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Kids Shoe")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Annex Store")).toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/business-reports/dead-stock") && request.url.includes("minimumQuantitySold=3"))).toBe(true);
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
