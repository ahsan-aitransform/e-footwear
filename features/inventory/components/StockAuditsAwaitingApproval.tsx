"use client";

import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { SectionCard } from "@/components/layout/SectionCard";
import { Button } from "@/components/ui/button";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import type { PaginatedResponse } from "@/lib/types/pagination";
import { InventoryDocumentStatusCodes, type StockAuditListItemResponse } from "../types/inventoryTypes";

// The audits that wait for the owner. Without a store they are those of every store the person may see (the owner approves all of them).
export function StockAuditsAwaitingApproval({ storeId, onAuditChosen }: Readonly<{ storeId: string | undefined; onAuditChosen: (auditId: string) => void }>) {
  const { translateMessage } = useTranslation();
  const pending = useApiQuery<PaginatedResponse<StockAuditListItemResponse>>(ApiEndpoints.inventory.stockAudits.list, {
    query: { storeId, statusCode: InventoryDocumentStatusCodes.pendingApproval },
  });
  const audits = pending.data?.items ?? [];
  return (
    <SectionCard title={translateMessage("inventory.audit.pending.title")} description={translateMessage("inventory.audit.pending.text")}>
      {pending.status === "loading" && <LoadingIndicator />}
      {pending.status === "success" && audits.length === 0 && <p className="text-sm text-muted-foreground">{translateMessage("inventory.audit.pending.none")}</p>}
      <ul className="space-y-2">
        {audits.map((audit) => (
          <li key={audit.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
            <span>
              {translateMessage("inventory.audit.pending.item", { store: audit.storeName, number: audit.documentNumber, date: audit.auditDate, pieces: formatQuantity(audit.scannedPieceCount) })}
            </span>
            <Button type="button" variant="outline" onClick={() => onAuditChosen(audit.id)}>
              {translateMessage("inventory.audit.pending.open")}
            </Button>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
