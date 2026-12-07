import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { DashboardResponse } from "../types";
import { DashboardPage } from "./DashboardPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/dashboard" }));

const nothing: DashboardResponse = { fromDate: "2026-12-07", toDate: "2026-12-07", sales: null, storeSales: null, topProducts: null, stock: null, cutSizeArticleCount: null, approvals: null, cash: null, unpaidSalary: null, ownSales: null };

async function open(answer: DashboardResponse) {
  const session = buildCompanyUserSession({ grantedPermissionCodes: [], hasAccessToAllStores: true });
  const handler = (request: RecordedRequest) => {
    if (request.url.endsWith("/auth/me")) return { body: session };
    if (request.url.includes("/stores")) return { body: [{ id: TEST_STORE_ID, code: "MAIN", name: "Main Store", isActive: true }] };
    return { body: answer };
  };
  await seedVerifiedSession(session, () => installFetchMock(handler));
  const requests = installFetchMock(handler);
  render(<DashboardPage />);
  return requests;
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("dashboard", () => {
  it("asks once on opening, without a store, and asks for new dates only on Show", async () => {
    const user = userEvent.setup();
    const requests = await open({ ...nothing, ownSales: { billCount: 2, pieceCount: 3, commissionAmount: null } });
    await screen.findByText("My bills");
    const asked = () => requests.filter((request) => request.url.includes("/dashboard"));
    expect(asked()).toHaveLength(1);
    expect(asked()[0].url).not.toContain("storeId");
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01T09:30" } });
    expect(asked()).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: /^Show/ }));
    await waitFor(() => expect(asked().at(-1)?.url).toContain("fromDate=2026-12-01&fromTime=09%3A30"));
  });

  it("shows profit with the sales when the server sends the cost", async () => {
    await open({ ...nothing, sales: { netSalesAmount: 5_000, billCount: 3, returnAmount: 0, discountAmount: 100, costAmount: 3_000 } });
    expect(await screen.findByText("Profit")).toBeTruthy();
    expect(screen.getByText("Rs 2,000")).toBeTruthy();
    expect(screen.queryByText("My bills")).toBeNull();
  });

  it("shows a cashier only their own selling", async () => {
    await open({ ...nothing, ownSales: { billCount: 2, pieceCount: 3, commissionAmount: null } });
    expect(await screen.findByText("My bills")).toBeTruthy();
    expect(screen.getByText("My commission")).toBeTruthy();
    expect(screen.queryByText("Net sales")).toBeNull();
    expect(screen.queryByText("Profit")).toBeNull();
  });
});
