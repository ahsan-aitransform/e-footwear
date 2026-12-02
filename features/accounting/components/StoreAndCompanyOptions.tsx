"use client";

import { COMPANY_SCOPE_VALUE } from "@/lib/constants/companyScope";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { StoreSummaryResponse } from "@/lib/types/store";
import { useAccessibleStores } from "../hooks/useAccessibleStores";

// The options of a store dropdown where the company itself may also be chosen (vouchers and opening balances). The company has no store and is
// offered only to people who may work in every store; the server refuses everybody else.
export function StoreAndCompanyOptions({ stores }: { stores: readonly StoreSummaryResponse[] }) {
  const { translateMessage } = useTranslation();
  const { mayChooseAllStores } = useAccessibleStores();
  return (
    <>
      {stores.map((store) => (
        <option key={store.id} value={store.id}>
          {store.name}
        </option>
      ))}
      {mayChooseAllStores && <option value={COMPANY_SCOPE_VALUE}>{translateMessage("accounting.common.company")}</option>}
    </>
  );
}
