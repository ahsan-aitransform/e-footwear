import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { CurrentSessionResponse } from "@/lib/types/session";
import type { AccountingPeriodResponse } from "../types/accountReportTypes";
import { AccountingPeriodsPage } from "./AccountingPeriodsPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/reports/trial-balance" }));


function sessionWith(...permissionCodes: string[]): CurrentSessionResponse {
  return buildCompanyUserSession({ grantedPermissionCodes: permissionCodes });
}

async function openScreen(session: CurrentSessionResponse, handler: (request: RecordedRequest) => { status?: number; body?: unknown }, screen_: React.ReactElement) {
  await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : handler(request))));
  const requests = installFetchMock(handler);
  render(screen_);
  return requests;
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("accounting periods screen", () => {
  const periods: AccountingPeriodResponse[] = [
    { periodStart: "2026-11-01", statusCode: "OPEN", closedAt: null, closedByName: null },
    { periodStart: "2026-10-01", statusCode: "CLOSED", closedAt: "2026-11-02T09:00:00Z", closedByName: "Owner One" },
  ];
  function server(request: RecordedRequest) {
    const path = request.url.replace("/api/v1", "");
    if (path === "/accounting-periods" && request.method === "GET") return { body: periods };
    if (path === "/accounting-periods/close") return { body: { ...periods[0], statusCode: "CLOSED", closedByName: "Owner One" } };
    return { status: 404, body: {} };
  }

  it("lists the months and offers close and reopen only to people who may approve", async () => {
    await openScreen(sessionWith(PermissionCodes.VOUCHER.ACCOUNTING_PERIODS.VIEW), server, <AccountingPeriodsPage />);
    expect(await screen.findByText("November 2026")).toBeInTheDocument();
    expect(screen.getByText("Owner One")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close month" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reopen month" })).not.toBeInTheDocument();
  });

  it("asks for confirmation before closing a month and then sends the first day of that month", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.VOUCHER.ACCOUNTING_PERIODS.VIEW, PermissionCodes.VOUCHER.ACCOUNTING_PERIODS.APPROVE),
      server,
      <AccountingPeriodsPage />,
    );
    await screen.findByText("November 2026");
    expect(screen.getByRole("button", { name: "Reopen month" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close month" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Close this month?")).toBeInTheDocument();
    expect(requests.some((request) => request.method === "POST")).toBe(false);

    await user.click(within(dialog).getByRole("button", { name: "Close month" }));

    const post = requests.find((request) => request.method === "POST");
    expect(post?.url).toContain("/accounting-periods/close");
    expect(post?.body).toEqual({ periodStart: "2026-11-01" });
  });
});
