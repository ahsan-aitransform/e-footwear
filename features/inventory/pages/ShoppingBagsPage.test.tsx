import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import { ShoppingBagsPage } from "./ShoppingBagsPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/inventory/shopping-bags" }));

const Bags = PermissionCodes.INVENTORY.SHOPPING_BAGS;
const store = { id: TEST_STORE_ID, code: "MAIN", name: "Main Store", isHeadOffice: false, isActive: true };
const stock = { storeId: TEST_STORE_ID, storeName: "Main Store", quantityOnHand: 40 };

async function openScreen(...permissionCodes: string[]) {
  const session = buildCompanyUserSession({ grantedPermissionCodes: permissionCodes });
  const handler = (request: RecordedRequest) => {
    const path = request.url.replace("/api/v1", "").split("?")[0];
    if (request.url.endsWith("/auth/me")) return { body: session };
    if (path === "/stores") return { body: [store] };
    if (path === "/inventory/shopping-bags/stock") return { body: [stock] };
    if (path === "/inventory/shopping-bags/movements") return { body: { items: [], page: 1, pageSize: 25, totalCount: 0 } };
    if (path === "/inventory/shopping-bags/additions" || path === "/inventory/shopping-bags/removals") return { body: { ...stock, quantityOnHand: 65 } };
    return { status: 404, body: {} };
  };
  await seedVerifiedSession(session, () => installFetchMock(handler));
  const requests = installFetchMock(handler);
  render(<ShoppingBagsPage />);
  await screen.findByRole("cell", { name: "40" });
  return requests;
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Shopping Bags screen", () => {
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

    expect(await within(dialog).findByText("Say why the bags are removed.")).toBeInTheDocument();
    expect(requests.some((request) => request.method === "POST")).toBe(false);
  });
});
