"use client";

import { useMemo } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import type { PurchaseReturnLineResponse, PurchaseReturnResponse } from "../types/purchaseReturnTypes";

// One purchase return as it was posted: store, vendor, date, reference and every returned size with its cost and amount. Printed by the Print button of the page.
export function PurchaseReturnDetailCard({ purchaseReturn }: { purchaseReturn: PurchaseReturnResponse }) {
  const { translateMessage } = useTranslation();
  const columns = useMemo<DataGridColumn<PurchaseReturnLineResponse>[]>(
    () => [
      { key: "barcode", header: translateMessage("inventory.column.barcode"), render: (line) => <span dir="ltr">{line.barcode}</span> },
      { key: "product", header: translateMessage("inventory.column.product"), render: (line) => line.productName },
      { key: "size", header: translateMessage("inventory.column.size"), render: (line) => line.sizeCode },
      { key: "quantity", header: translateMessage("inventory.column.quantity"), alignment: "end", render: (line) => formatQuantity(line.quantity), totalCell: formatQuantity(purchaseReturn.totalQuantity) },
      { key: "unitCost", header: translateMessage("purchaseReturn.column.unitCost"), alignment: "end", render: (line) => formatWholeRupees(line.unitCostAmount) },
      { key: "amount", header: translateMessage("purchaseReturn.column.amount"), alignment: "end", render: (line) => formatWholeRupees(line.amountAmount), totalCell: formatWholeRupees(purchaseReturn.totalAmount) },
    ],
    [purchaseReturn.totalAmount, purchaseReturn.totalQuantity, translateMessage],
  );
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {purchaseReturn.storeName} · {purchaseReturn.vendorName} · {purchaseReturn.returnDate}
        {purchaseReturn.vendorReference ? ` · ${purchaseReturn.vendorReference}` : ""}
      </p>
      {purchaseReturn.note && <p className="text-sm">{purchaseReturn.note}</p>}
      <DataGridTable
        rows={purchaseReturn.lines}
        columns={columns}
        getRowKey={(line) => String(line.lineNumber)}
        caption={translateMessage("purchaseReturn.lastPosted", { number: purchaseReturn.documentNumber })}
        emptyTitle={translateMessage("purchaseReturn.empty")}
        showTotalsRow
        totalsRowLabel={translateMessage("inventory.column.totals")}
      />
    </div>
  );
}
