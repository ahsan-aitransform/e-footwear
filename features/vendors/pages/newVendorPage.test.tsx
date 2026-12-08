import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StaffFormDialog } from "@/features/staff/components/StaffFormDialog";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { installFetchMock } from "@/tests/support/fetchMock";
import { buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import { NewVendorPage } from "./NewVendorPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/vendors/new" }));

async function signIn(permissionCodes: string[]) {
  const session = buildCompanyUserSession({ grantedPermissionCodes: permissionCodes });
  await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : { body: [] })));
  installFetchMock(() => ({ body: [] }));
}

describe("new vendor form", () => {
  beforeEach(async () => {
    await resetBrowserStateForTests();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks for no birth date", async () => {
    await signIn([PermissionCodes.VENDORS.NEW_VENDOR.VIEW, PermissionCodes.VENDORS.NEW_VENDOR.ADD]);
    render(<NewVendorPage />);

    expect(await screen.findByLabelText(/E-mail|Email/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Birth date/i)).not.toBeInTheDocument();
  });

  it("is not changed for staff, who still have one", async () => {
    await signIn([PermissionCodes.HUMAN_RESOURCES.NEW_STAFF.VIEW, PermissionCodes.HUMAN_RESOURCES.NEW_STAFF.ADD]);
    render(<StaffFormDialog onClose={vi.fn()} onSaved={vi.fn()} />);

    expect(await screen.findByLabelText(/Birth date/i)).toBeInTheDocument();
  });
});
