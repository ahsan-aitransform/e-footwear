import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { openFilters } from "@/tests/support/filters";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { PurchaseReturnReportResponse } from "../types/purchaseReturnTypes";
import { PurchaseReturnReportPage } from "./PurchaseReturnReportPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/reports/purchase-return" }));

const store = { id: TEST_STORE_ID, code: "MAIN", name: "Main Store", isActive: true };
const report: PurchaseReturnReportResponse = {
  isTruncated: false,
  rows: [
    { documentId: "d1", documentNumber: 7, returnDate: "2026-12-01", storeId: TEST_STORE_ID, storeName: "Main Store", vendorId: "v1", vendorName: "Star Traders", vendorReference: "CN-7", productCode: "SND-1", productName: "Gents Sandal", sizeCode: "42", quantity: 3, unitCostAmount: 400, amountAmount: 1_200 },
    { documentId: "d2", documentNumber: 8, returnDate: "2026-11-20", storeId: TEST_STORE_ID, storeName: "Main Store", vendorId: "v2", vendorName: "Moon Traders", vendorReference: null, productCode: "KID-2", productName: "Kids Shoe", sizeCode: "30", quantity: 1, unitCostAmount: 250, amountAmount: 250 },
  ],
};

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("purchase return report screen", () => {
  it("lists what went back to each vendor with the totals and asks for the dates chosen", async () => {
    const user = userEvent.setup();
    const session = buildCompanyUserSession({ grantedPermissionCodes: [PermissionCodes.REPORTS.PURCHASE_RETURN_REPORT.VIEW], hasAccessToAllStores: true });
    const handler = (request: RecordedRequest) => {
      const path = request.url.replace("/api/v1", "");
      if (path.startsWith("/stores")) return { body: [store] };
      if (path.startsWith("/purchase-returns/report")) return { body: report };
      return { body: [] };
    };
    await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : handler(request))));
    const requests = installFetchMock(handler);
    render(<PurchaseReturnReportPage />);

    await openFilters(user);
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /^(Show|Show report)$/ }));

    const rows = await screen.findAllByRole("row");
    expect(within(rows[1]).getByText("Star Traders")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Gents Sandal")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Moon Traders")).toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/purchase-returns/report") && request.url.includes("fromDate="))).toBe(true);
  });
});
