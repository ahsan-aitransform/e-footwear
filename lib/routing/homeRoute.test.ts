import { describe, expect, it } from "vitest";
import { ApplicationRoutes } from "@/lib/constants/applicationRoutes";
import { RoleCodes } from "@/lib/constants/roleCodes";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { buildCompanyUserSession } from "@/tests/support/sessionFixtures";
import { homeRouteForSession } from "./homeRoute";

const newSale = PermissionCodes.INVOICE.NEW_SALE.VIEW;

const homeFor = (roleCode: string, ...grantedPermissionCodes: string[]) => homeRouteForSession(buildCompanyUserSession({ roleCode, grantedPermissionCodes }));

describe("the start page of a company user", () => {
  it("is New Sale for a cashier who may open it", () => {
    expect(homeFor(RoleCodes.cashierSalesman, newSale)).toBe(ApplicationRoutes.newSale);
  });
  it("is the Dashboard for a cashier without New Sale", () => {
    expect(homeFor(RoleCodes.cashierSalesman)).toBe(ApplicationRoutes.dashboard);
  });
  it("is the Dashboard for every other role, even with New Sale", () => {
    for (const roleCode of [RoleCodes.companyOwner, RoleCodes.storeManager, RoleCodes.accountant]) expect(homeFor(roleCode, newSale)).toBe(ApplicationRoutes.dashboard);
  });
});
