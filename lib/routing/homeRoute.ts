import { ApplicationRoutes } from "@/lib/constants/applicationRoutes";
import { RoleCodes } from "@/lib/constants/roleCodes";
import type { CurrentSessionResponse } from "@/lib/types/session";
import { buildNavigationTree } from "./buildNavigationTree";

// Where a signed-in person starts. Platform administrators have their own area; a company user with a temporary
// password may only change it. A cashier starts on New Sale, so counter work is not slowed; everyone else starts on the Dashboard.
// A cashier without New Sale starts there too.
export function homeRouteForSession(session: CurrentSessionResponse): string {
  if (session.audience === "PLATFORM_ADMINISTRATOR") return ApplicationRoutes.platformCompanies;
  if (session.mustChangePassword) return ApplicationRoutes.changePassword;
  const menuPaths: string[] = buildNavigationTree(session).flatMap((group) => group.items.map((item) => item.href));
  if (session.roleCode === RoleCodes.cashierSalesman && menuPaths.includes(ApplicationRoutes.newSale)) return ApplicationRoutes.newSale;
  return ApplicationRoutes.dashboard;
}

export function signInRouteForAudience(audience: "platformAdministrator" | "companyUser"): string {
  return audience === "platformAdministrator" ? ApplicationRoutes.platformSignIn : ApplicationRoutes.companySignIn;
}
