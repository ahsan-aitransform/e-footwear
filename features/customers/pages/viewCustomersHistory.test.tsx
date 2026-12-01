import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import { ViewCustomersPage } from "./ViewCustomersPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/customers" }));

const customer = { id: "c1", name: "Haji Rafiq", phone: "0300 1234567", email: null, cityId: null, cityName: null, statusCode: "ACTIVE", customerTypeCode: "REGULAR", rowVersion: 1 };

async function openScreen(...permissionCodes: string[]) {
  const session = buildCompanyUserSession({ grantedPermissionCodes: permissionCodes });
  const handler = (request: RecordedRequest) => {
    if (request.url.includes("/auth/me")) return { body: session };
    if (request.url.includes("/customers/c1/purchases")) return { body: { items: [], pageNumber: 1, pageSize: 10, totalCount: 0 } };
    if (request.url.includes("/customers")) return { body: { items: [customer], pageNumber: 1, pageSize: 25, totalItemCount: 1 } };
    return { body: [] };
  };
  await seedVerifiedSession(session, () => installFetchMock(handler));
  const requests = installFetchMock(handler);
  render(<ViewCustomersPage />);
  expect(await screen.findByText("Haji Rafiq")).toBeInTheDocument();
  return requests;
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("View Customers history", () => {
  it("shows a History button in place of the status and opens the customer's purchases", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(PermissionCodes.CUSTOMERS.VIEW_CUSTOMERS.VIEW, PermissionCodes.INVOICE.VIEW_INVOICES.VIEW);
    expect(screen.queryByRole("columnheader", { name: /Status/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "History" }));

    expect(await screen.findByRole("dialog", { name: "Purchase history of Haji Rafiq" })).toBeInTheDocument();
    expect(await screen.findByText("This customer has not bought anything yet.")).toBeInTheDocument();
    expect(requests.some((request) => request.url.includes("/customers/c1/purchases"))).toBe(true);
  });

  it("offers no history to a person who may not view invoices", async () => {
    await openScreen(PermissionCodes.CUSTOMERS.VIEW_CUSTOMERS.VIEW);

    expect(screen.queryByRole("button", { name: "History" })).not.toBeInTheDocument();
  });
});
