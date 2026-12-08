"use client";

import { useCurrentSession } from "./useSessionState";

// A person who works in exactly one store (usually a manager or cashier). A store filter would offer them nothing to choose, so the screens leave it out;
// the server limits what they see to their store anyway.
export function useIsSingleStoreUser(): boolean {
  const session = useCurrentSession();
  return session?.audience === "COMPANY_USER" && !session.hasAccessToAllStores && session.accessibleStoreIds.length === 1;
}
