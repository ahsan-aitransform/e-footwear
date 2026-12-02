import { describe, expect, it } from "vitest";
import { accountsOfSellingStore } from "./storePaymentAccounts";

const account = (accountId: string, kindCode: "CASH" | "BANK", storeId: string | null) => ({ accountId, code: accountId, title: accountId, kindCode, storeId });
const accounts = [
  account("company-cash", "CASH", null),
  account("main-cash", "CASH", "main"),
  account("second-cash", "CASH", "second"),
  account("company-bank", "BANK", null),
];

describe("accountsOfSellingStore", () => {
  it("offers the store's own cash and the company bank, never another store's account", () => {
    expect(accountsOfSellingStore(accounts, "second").map((one) => one.accountId)).toEqual(["second-cash", "company-bank"]);
  });

  it("falls back to the company for a store without its own account", () => {
    expect(accountsOfSellingStore(accounts, "new-store").map((one) => one.accountId)).toEqual(["company-cash", "company-bank"]);
  });
});
