"use client";

import { Minus, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import { FilterToolbar } from "@/components/data/FilterToolbar";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { FormResultNotice, InlineNotice } from "@/components/feedback/InlineNotice";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { DateField, isValidIsoDate } from "@/components/forms/DateField";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { Button } from "@/components/ui/button";
import { ReportStoreSelect } from "@/features/accounting/components/ReportStoreSelect";
import { isIsoDateRangeOrdered, todayAsIsoDate } from "@/features/accounting/logic/reportDates";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { ShoppingBagStockDialog } from "../components/ShoppingBagStockDialog";
import type { ShoppingBagDailyResponse, ShoppingBagDayResponse, ShoppingBagStockResponse } from "../types/inventoryTypes";

type StockChange = { store: ShoppingBagStockResponse; isRemoval: boolean };

const DAYS_SHOWN_AT_FIRST = 30;

function daysAgoAsIsoDate(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

// Shopping Bags: the bags added and used, one row per store and day (what the day began with, what was added, what sales used, what was removed and what
// was left), with the totals under it; and below, the bags each store holds now, where bags are added and removed (the owner, the store managers and the
// cashiers). A sale takes its bags out when it is saved, and the invoice list shows how many each invoice took.
export function ShoppingBagsPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const mayAdd = hasPermission(PermissionCodes.INVENTORY.SHOPPING_BAGS.ADD);
  const mayRemove = hasPermission(PermissionCodes.INVENTORY.SHOPPING_BAGS.EDIT);
  const stock = useApiQuery<ShoppingBagStockResponse[]>(ApiEndpoints.inventory.shoppingBags.stock);
  const [change, setChange] = useState<StockChange | null>(null);

  const [filters, setFilters] = useState({ storeId: "", fromDate: daysAgoAsIsoDate(DAYS_SHOWN_AT_FIRST), toDate: todayAsIsoDate() });
  // The days load when the screen opens, and again when Show is pressed.
  const [asked, setAsked] = useState(filters);
  const [message, setMessage] = useErrorMessage();
  const daily = useApiQuery<ShoppingBagDailyResponse>(ApiEndpoints.inventory.shoppingBags.daily, {
    query: { storeId: asked.storeId || undefined, fromDate: asked.fromDate, toDate: asked.toDate },
  });

  function handleShow() {
    setMessage(undefined);
    if (!isValidIsoDate(filters.fromDate) || !isValidIsoDate(filters.toDate)) {
      setMessage(translateMessage("fields.invalidDate"));
      return false;
    }
    if (!isIsoDateRangeOrdered(filters.fromDate, filters.toDate)) {
      setMessage(translateMessage("inventory.report.dateOrder"));
      return false;
    }
    setAsked(filters);
    daily.refetch();
  }

  const dailyColumns = useMemo<DataGridColumn<ShoppingBagDayResponse>[]>(
    () => [
      { key: "date", header: translateMessage("inventory.bags.date"), render: (row) => <span dir="ltr">{row.date}</span> },
      { key: "store", header: translateMessage("inventory.common.store"), render: (row) => row.storeName },
      { key: "opening", header: translateMessage("inventory.bags.column.opening"), alignment: "end", render: (row) => formatQuantity(row.opening) },
      { key: "added", header: translateMessage("inventory.bags.column.added"), alignment: "end", render: (row) => formatQuantity(row.added), totalCell: daily.data ? formatQuantity(daily.data.totalAdded) : "" },
      { key: "used", header: translateMessage("inventory.bags.column.used"), alignment: "end", render: (row) => formatQuantity(row.usedInSales), totalCell: daily.data ? formatQuantity(daily.data.totalUsedInSales) : "" },
      { key: "removed", header: translateMessage("inventory.bags.column.removed"), alignment: "end", render: (row) => formatQuantity(row.removed), totalCell: daily.data ? formatQuantity(daily.data.totalRemoved) : "" },
      { key: "remaining", header: translateMessage("inventory.bags.column.remaining"), alignment: "end", render: (row) => <span className="font-medium">{formatQuantity(row.remaining)}</span> },
      { key: "reasons", header: translateMessage("inventory.bags.column.reasons"), isSecondary: true, render: (row) => row.removalReasons ?? "" },
    ],
    [daily.data, translateMessage],
  );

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

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("inventory.bags.title")} subtitle={translateMessage("inventory.bags.subtitle")} />
      <SectionCard title={translateMessage("inventory.bags.dailyTitle")} isPadded={false}>
        <div className="space-y-3 px-5 pb-3 pt-4 sm:px-6">
          <FilterToolbar submitLabel={translateMessage("inventory.report.show")} onSubmit={handleShow}>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReportStoreSelect name="shoppingBagStore" storeId={filters.storeId} onStoreIdChange={(storeId) => setFilters((current) => ({ ...current, storeId }))} />
              <DateField label={translateMessage("inventory.common.fromDate")} name="shoppingBagFrom" value={filters.fromDate} onValueChange={(fromDate) => setFilters((current) => ({ ...current, fromDate }))} />
              <DateField label={translateMessage("inventory.common.toDate")} name="shoppingBagTo" value={filters.toDate} onValueChange={(toDate) => setFilters((current) => ({ ...current, toDate }))} />
            </div>
          </FilterToolbar>
          <FormResultNotice errorMessage={message} />
        </div>
        <DataGridTable
          rows={daily.data?.rows ?? []}
          columns={dailyColumns}
          getRowKey={(row) => `${row.date}-${row.storeId}`}
          caption={translateMessage("inventory.bags.dailyTitle")}
          isLoading={daily.status === "loading" && !daily.data}
          errorMessage={daily.status === "error" ? daily.problem?.message : undefined}
          emptyTitle={translateMessage("inventory.bags.noDaily")}
          showTotalsRow
          totalsRowLabel={translateMessage("inventory.bags.totals")}
        />
      </SectionCard>
      <SectionCard title={translateMessage("inventory.bags.stockTitle")} isPadded={false}>
        {stock.status === "loading" && !stock.data && <LoadingIndicator />}
        {stock.status === "error" && <InlineNotice>{stock.problem?.message}</InlineNotice>}
        {stock.data && (
          <DataGridTable rows={stock.data} columns={stockColumns} getRowKey={(row) => row.storeId} caption={translateMessage("inventory.bags.stockTitle")} emptyTitle={translateMessage("inventory.bags.noStores")} />
        )}
      </SectionCard>
      {change && (
        <ShoppingBagStockDialog
          store={change.store}
          isRemoval={change.isRemoval}
          onClose={() => setChange(null)}
          onSaved={() => {
            setChange(null);
            stock.refetch();
            daily.refetch();
          }}
        />
      )}
    </div>
  );
}
