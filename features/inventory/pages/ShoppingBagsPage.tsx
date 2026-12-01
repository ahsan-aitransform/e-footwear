"use client";

import { Minus, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import { ServerPaginatedDataGrid } from "@/components/data/ServerPaginatedDataGrid";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { Button } from "@/components/ui/button";
import { ReportStoreSelect } from "@/features/accounting/components/ReportStoreSelect";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { ShoppingBagStockDialog } from "../components/ShoppingBagStockDialog";
import type { ShoppingBagMovementResponse, ShoppingBagStockResponse } from "../types/inventoryTypes";

type StockChange = { store: ShoppingBagStockResponse; isRemoval: boolean };

// Shopping Bags: the free bags each store holds, adding and removing them (the owner, the store managers and the cashiers), and the history of every change,
// including the bags given with each sale.
export function ShoppingBagsPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const mayAdd = hasPermission(PermissionCodes.INVENTORY.SHOPPING_BAGS.ADD);
  const mayRemove = hasPermission(PermissionCodes.INVENTORY.SHOPPING_BAGS.EDIT);
  const stock = useApiQuery<ShoppingBagStockResponse[]>(ApiEndpoints.inventory.shoppingBags.stock);
  const [change, setChange] = useState<StockChange | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [historyStoreId, setHistoryStoreId] = useState("");

  const stockColumns: DataGridColumn<ShoppingBagStockResponse>[] = [
    { key: "store", header: translateMessage("inventory.common.store"), render: (row) => row.storeName },
    { key: "quantity", header: translateMessage("inventory.bags.inStock"), alignment: "end", render: (row) => formatQuantity(row.quantityOnHand) },
    ...(mayAdd || mayRemove
      ? [
          {
            key: "actions",
            header: translateMessage("inventory.bags.actions"),
            alignment: "end" as const,
            isSortable: false,
            render: (row: ShoppingBagStockResponse) => (
              <div className="flex justify-end gap-2">
                {mayAdd && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setChange({ store: row, isRemoval: false })}>
                    <Plus />
                    {translateMessage("inventory.bags.add")}
                  </Button>
                )}
                {mayRemove && (
                  <Button type="button" variant="ghost" size="sm" disabled={row.quantityOnHand === 0} onClick={() => setChange({ store: row, isRemoval: true })}>
                    <Minus />
                    {translateMessage("inventory.bags.remove")}
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const historyColumns = useMemo<DataGridColumn<ShoppingBagMovementResponse>[]>(
    () => [
      { key: "createdAt", header: translateMessage("inventory.bags.date"), isSortable: false, render: (row) => new Date(row.createdAt).toLocaleString() },
      { key: "store", header: translateMessage("inventory.common.store"), isSortable: false, render: (row) => row.storeName },
      { key: "type", header: translateMessage("inventory.bags.change"), isSortable: false, render: (row) => translateMessage(`inventory.bags.type.${row.movementTypeCode}`) },
      { key: "quantity", header: translateMessage("inventory.bags.quantity"), alignment: "end", isSortable: false, render: (row) => <span dir="ltr">{row.quantity > 0 ? `+${row.quantity}` : row.quantity}</span> },
      { key: "left", header: translateMessage("inventory.bags.left"), alignment: "end", isSortable: false, render: (row) => formatQuantity(row.balanceAfter) },
      { key: "invoice", header: translateMessage("inventory.bags.invoice"), isSortable: false, render: (row) => row.invoiceNumber ?? "" },
      { key: "note", header: translateMessage("inventory.bags.note"), isSortable: false, isSecondary: true, render: (row) => row.note ?? "" },
      { key: "by", header: translateMessage("inventory.bags.by"), isSortable: false, isSecondary: true, render: (row) => row.createdByName ?? "" },
    ],
    [translateMessage],
  );

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("inventory.bags.title")} subtitle={translateMessage("inventory.bags.subtitle")} />
      <SectionCard title={translateMessage("inventory.bags.stockTitle")} isPadded={false}>
        {stock.status === "loading" && !stock.data && <LoadingIndicator />}
        {stock.status === "error" && <InlineNotice>{stock.problem?.message}</InlineNotice>}
        {stock.data && (
          <DataGridTable rows={stock.data} columns={stockColumns} getRowKey={(row) => row.storeId} caption={translateMessage("inventory.bags.stockTitle")} emptyTitle={translateMessage("inventory.bags.noStores")} />
        )}
      </SectionCard>
      <SectionCard title={translateMessage("inventory.bags.historyTitle")} isPadded={false}>
        <ServerPaginatedDataGrid<ShoppingBagMovementResponse>
          filterFields={
            <div className="space-y-4">
              <ReportStoreSelect name="shoppingBagHistoryStore" storeId={historyStoreId} onStoreIdChange={setHistoryStoreId} />
            </div>
          }
          path={ApiEndpoints.inventory.shoppingBags.movements}
          columns={historyColumns}
          getRowKey={(row) => row.id}
          caption={translateMessage("inventory.bags.historyTitle")}
          emptyTitle={translateMessage("inventory.bags.noHistory")}
          filters={{ storeId: historyStoreId || undefined }}
          isSearchEnabled={false}
          refreshKey={historyRefresh}
        />
      </SectionCard>
      {change && (
        <ShoppingBagStockDialog
          store={change.store}
          isRemoval={change.isRemoval}
          onClose={() => setChange(null)}
          onSaved={() => {
            setChange(null);
            stock.refetch();
            setHistoryRefresh((counter) => counter + 1);
          }}
        />
      )}
    </div>
  );
}
