import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { openFilters } from "@/tests/support/filters";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { CurrentSessionResponse } from "@/lib/types/session";
import type { AccountingPeriodResponse, TrialBalanceResponse } from "../types/accountReportTypes";
import { AccountBalancePage } from "./AccountBalancePage";
import { AccountLedgerPage } from "./AccountLedgerPage";
import { AccountingPeriodsPage } from "./AccountingPeriodsPage";
import { TrialBalancePage } from "./TrialBalancePage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/reports/trial-balance" }));

const store = { id: TEST_STORE_ID, code: "MAIN", name: "Main Store", isHeadOffice: false, isActive: true };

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

function trialBalance(overrides: Partial<TrialBalanceResponse> = {}): TrialBalanceResponse {
  return {
    asOfDate: "2026-11-30",
    storeId: null,
    rows: [
      { groupCode: "101", groupTitle: "Cash", mainTypeCode: "ASSET", totalDebitAmount: 25_000, totalCreditAmount: 60_000, balanceDebitAmount: 0, balanceCreditAmount: 35_000, storeId: TEST_STORE_ID, storeName: "Main Store" },
      { groupCode: "103", groupTitle: "Subledger control", mainTypeCode: "ASSET", totalDebitAmount: 60_000, totalCreditAmount: 25_000, balanceDebitAmount: 35_000, balanceCreditAmount: 0, storeId: TEST_STORE_ID, storeName: "Main Store" },
    ],
    totalDebitAmount: 85_000,
    totalCreditAmount: 85_000,
    totalBalanceDebitAmount: 35_000,
    totalBalanceCreditAmount: 35_000,
    isBalanced: true,
    ...overrides,
  };
}

describe("account ledger screen", () => {
  const account = { accountId: "a1", code: "1010", title: "Cash in hand", mainTypeCode: "ASSET", groupCode: "101", groupTitle: "Cash", storeId: TEST_STORE_ID, storeName: "Main Store" };

  it("offers every account as soon as the box is opened, and narrows the list while typing", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.ACCOUNT_LEDGER.VIEW),
      (request) => {
        const path = request.url.replace("/api/v1", "");
        if (path.startsWith("/stores")) return { body: [store] };
        if (path.startsWith("/account-reports/accounts")) return { body: [account, { ...account, accountId: "a2", code: "1020", title: "Bank", groupCode: "102", groupTitle: "Bank" }] };
        return { status: 404, body: {} };
      },
      <AccountLedgerPage />,
    );
    await openFilters(user);

    const box = screen.getByRole("combobox", { name: /^Account/ });
    await user.click(box);
    expect(await screen.findByRole("option", { name: /^Bank/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /^Cash in hand/ })).not.toHaveTextContent("1010");
    // the code is not shown, but typing it still finds the account
    await user.type(box, "1010");
    expect(screen.queryByRole("option", { name: /^Bank/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /^Cash in hand/ }));
    expect(box).toHaveValue("Cash in hand");
    await user.click(screen.getByRole("button", { name: "Show report" }));

    await waitFor(() => expect(requests.some((request) => request.url.includes("/account-reports/ledger") && request.url.includes("accountId=a1"))).toBe(true));
    // from the start of the month to the end of today, with the times
    const asked = requests.find((request) => request.url.includes("/account-reports/ledger"))!.url;
    expect(asked).toMatch(/fromDate=\d{4}-\d{2}-01&fromTime=00%3A00/);
    expect(asked).toMatch(/toTime=23%3A59/);
  });

  it("asks for the accounts of the chosen store, and the store stands first", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.ACCOUNT_LEDGER.VIEW),
      (request) => {
        const path = request.url.replace("/api/v1", "");
        if (path.startsWith("/stores")) return { body: [store] };
        if (path.startsWith("/account-reports/accounts")) return { body: [account] };
        return { status: 404, body: {} };
      },
      <AccountLedgerPage />,
    );
    await openFilters(user);
    const dialog = screen.getByRole("dialog");
    const fields = [...dialog.querySelectorAll("select, input")];
    expect(fields[0].tagName).toBe("SELECT");

    await within(dialog).findByRole("option", { name: "Main Store" });
    await user.selectOptions(fields[0] as HTMLSelectElement, TEST_STORE_ID);

    await waitFor(() => expect(requests.some((request) => request.url.includes(`/account-reports/accounts?storeId=${TEST_STORE_ID}`))).toBe(true));
  });
});

describe("account balance screen", () => {
  it("offers the account types of the chosen store", async () => {
    const user = userEvent.setup();
    const requests = await openScreen(
      sessionWith(PermissionCodes.REPORTS.ACCOUNT_BALANCE.VIEW),
      (request) => {
        const path = request.url.replace("/api/v1", "");
        if (path.startsWith("/stores")) return { body: [store] };
        if (path.startsWith("/account-reports/balance-types?storeId=")) return { body: [{ filterCode: "GROUP:101", title: "Cash of the store" }] };
        if (path.startsWith("/account-reports/balance-types")) return { body: [{ filterCode: "GROUP:301", title: "Capital" }] };
        return { status: 404, body: {} };
      },
      <AccountBalancePage />,
    );
    await openFilters(user);
    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("option", { name: "Capital" })).toBeInTheDocument();
    await within(dialog).findByRole("option", { name: "Main Store" });

    await user.selectOptions(within(dialog).getByLabelText("Store"), TEST_STORE_ID);

    expect(await within(dialog).findByRole("option", { name: "Cash of the store" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("option", { name: "Capital" })).not.toBeInTheDocument();
    expect(requests.some((request) => request.url.includes(`/account-reports/balance-types?storeId=${TEST_STORE_ID}`))).toBe(true);
  });
});

describe("trial balance screen", () => {
  function serverReturning(report: TrialBalanceResponse) {
    return (request: RecordedRequest) => {
      const path = request.url.replace("/api/v1", "");
      if (path.startsWith("/stores")) return { body: [store] };
      if (path.startsWith("/account-reports/trial-balance")) return { body: report };
      return { status: 404, body: {} };
    };
  }
  const permissions = [PermissionCodes.REPORTS.TRIAL_BALANCE.VIEW, PermissionCodes.REPORTS.TRIAL_BALANCE.PRINT];

  it("shows the account heads with their totals and that the books balance", async () => {
    const user = userEvent.setup();
    await openScreen(sessionWith(...permissions), serverReturning(trialBalance()), <TrialBalancePage />);

    await openFilters(user);
    await user.click(screen.getByRole("button", { name: "Show report" }));

    expect(await screen.findByText("The books balance: total debit equals total credit.")).toBeInTheDocument();
    expect(screen.getByText("Cash")).toBeInTheDocument();
    expect(screen.getByTestId("trial-total-debit")).toHaveTextContent("Rs 85,000");
    expect(screen.getByTestId("trial-total-credit")).toHaveTextContent("Rs 85,000");
    // "All stores" was asked for, so every row names its store
    expect(screen.getByRole("columnheader", { name: "Store" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Print" })).toBeInTheDocument();
  });

  it("says so loudly when total debit and total credit differ", async () => {
    const user = userEvent.setup();
    await openScreen(sessionWith(...permissions), serverReturning(trialBalance({ totalCreditAmount: 80_000, isBalanced: false })), <TrialBalancePage />);

    await openFilters(user);
    await user.click(screen.getByRole("button", { name: "Show report" }));

    expect(await screen.findByText(/Total debit and total credit differ/)).toBeInTheDocument();
  });

  it("does not offer printing without the Print permission", async () => {
    const user = userEvent.setup();
    await openScreen(sessionWith(PermissionCodes.REPORTS.TRIAL_BALANCE.VIEW), serverReturning(trialBalance()), <TrialBalancePage />);

    await openFilters(user);
    await user.click(screen.getByRole("button", { name: "Show report" }));
    await screen.findByText("Cash");

    expect(screen.queryByRole("button", { name: "Print" })).not.toBeInTheDocument();
  });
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
