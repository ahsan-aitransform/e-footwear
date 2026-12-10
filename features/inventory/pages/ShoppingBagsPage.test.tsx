import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import { ShoppingBagsPage } from "./ShoppingBagsPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/inventory/shopping-bags" }));

const Bags = PermissionCodes.INVENTORY.SHOPPING_BAGS;
const store = { id: TEST_STORE_ID, code: "MAIN", name: "Main Store", isActive: true };
const stock = { storeId: TEST_STORE_ID, storeName: "Main Store", quantityOnHand: 40 };
const daily = {
  rows: [
    { storeId: TEST_STORE_ID, storeName: "Main Store", date: "2026-12-02", opening: 30, added: 20, usedInSales: 8, removed: 2, remaining: 40, removalReasons: "Torn" },
    { storeId: TEST_STORE_ID, storeName: "Main Store", date: "2026-12-01", opening: 35, added: 0, usedInSales: 5, removed: 0, remaining: 30, removalReasons: null },
  ],
  totalAdded: 20,
  totalUsedInSales: 13,
  totalRemoved: 2,
};

async function openScreen(...permissionCodes: string[]) {
  return openScreenAs(false, ...permissionCodes);
}

async function openScreenAs(hasAccessToAllStores: boolean, ...permissionCodes: string[]) {
  const session = buildCompanyUserSession({ grantedPermissionCodes: permissionCodes, hasAccessToAllStores });
  const handler = (request: RecordedRequest) => {
    const path = request.url.replace("/api/v1", "").split("?")[0];
    if (request.url.endsWith("/auth/me")) return { body: session };
    if (path === "/stores") return { body: [store] };
    if (path === "/inventory/shopping-bags/stock") return { body: [stock] };
    if (path === "/inventory/shopping-bags/daily") return { body: daily };
    if (path === "/inventory/shopping-bags/additions" || path === "/inventory/shopping-bags/removals") return { body: { ...stock, quantityOnHand: 65 } };
    return { status: 404, body: {} };
  };
  await seedVerifiedSession(session, () => installFetchMock(handler));
  const requests = installFetchMock(handler);
  render(<ShoppingBagsPage />);
  await within(await screen.findByRole("table", { name: "Bags in stock now" })).findByRole("cell", { name: "40" });
  return requests;
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Shopping Bags screen", () => {
  it("shows one row per day with opening, added, used, removed and remaining, the totals above them, and the stock now below", async () => {
    await openScreen(Bags.VIEW);

    const headers = (await screen.findAllByRole("columnheader")).map((header) => header.textContent?.trim());
    expect(headers.slice(0, 8)).toEqual(["Date", "Store", "Opening", "Added", "Used in sales", "Removed", "Remaining", "Why removed"]);
    const rows = screen.getAllByRole("row");
    expect(within(rows[2]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["2026-12-02", "Main Store", "30", "20", "8", "2", "40", "Torn"]);
    expect(within(screen.getByRole("row", { name: /Totals/ })).getAllByRole("cell").map((cell) => cell.textContent)).toContain("13");
    const days = screen.getByRole("table", { name: "Bags added and used, day by day" });
    const stockNow = screen.getByRole("table", { name: "Bags in stock now" });
    expect(days.compareDocumentPosition(stockNow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("asks for the days of the chosen store and dates only when Show is pressed", async () => {
    const user = userEvent.setup();
    const requests = await openScreenAs(true, Bags.VIEW);
    const asks = () => requests.filter((request) => request.url.includes("/shopping-bags/daily")).length;
    const before = asks();

    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.selectOptions(await screen.findByLabelText("Store"), TEST_STORE_ID);
    expect(asks()).toBe(before);
    await user.click(screen.getByRole("button", { name: "Show" }));

    await waitFor(() => expect(requests.some((request) => request.url.includes("/shopping-bags/daily") && request.url.includes(`storeId=${TEST_STORE_ID}`))).toBe(true));
  });

  it("offers no store filter to a person who works in one store", async () => {
    const user = userEvent.setup();
    await openScreen(Bags.VIEW);

    await user.click(screen.getByRole("button", { name: /^Filters/ }));

    expect(await screen.findByRole("button", { name: "Show" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Store")).not.toBeInTheDocument();
  });

  it("shows the stock without any change buttons to a person who may only look", async () => {
    await openScreen(Bags.VIEW);
    expect(screen.queryByRole("button", { name: "Add bags" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove bags" })).not.toBeInTheDocument();
  });

  it("adds bags to a store with one client transaction id", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(Bags.VIEW, Bags.ADD);
    await user.click(screen.getByRole("button", { name: "Add bags" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Number of bags/), "25");
    await user.click(within(dialog).getByRole("button", { name: "Add bags" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const post = requests.find((request) => request.method === "POST");
    expect(post?.url).toContain("/inventory/shopping-bags/additions");
    const body = post?.body as Record<string, unknown>;
    expect(body).toMatchObject({ storeId: TEST_STORE_ID, quantity: 25, note: null });
    expect(post?.headers["idempotency-key"]).toBe(body.clientTransactionId);
  });

  it("asks why bags are removed before sending anything", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(Bags.VIEW, Bags.EDIT);
    await user.click(screen.getByRole("button", { name: "Remove bags" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Number of bags/), "2");
    await user.click(within(dialog).getByRole("button", { name: "Remove bags" }));

    expect(await screen.findByText("Say why the bags are removed.")).toBeInTheDocument();
    expect(requests.some((request) => request.method === "POST")).toBe(false);
  });
});
