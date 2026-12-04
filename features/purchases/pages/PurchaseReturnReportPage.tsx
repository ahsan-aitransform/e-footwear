"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { useReportSearch } from "@/components/data/useReportSearch";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { PrintButton, PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { ExportCsvButton } from "@/features/catalogue/components/ExportCsvButton";
import { InventoryReportFilterBar, type InventoryReportFilters } from "@/features/inventory/components/InventoryReportFilterBar";
import { ChartCard, RankedBars, StatTile, StatTiles, type ChartSeries } from "@/features/reports/components/ReportCharts";
import { sumOf, type ChartPoint } from "@/features/reports/logic/reportFigures";
import { VendorPicker } from "../components/VendorPicker";
import type { PurchaseReturnReportResponse, PurchaseReturnReportRowResponse, VendorLookupItemResponse } from "../types/purchaseReturnTypes";
import { productFilterQuery } from "@/features/catalogue/components/ProductFilterFields";

const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;

type Shown = { filters: InventoryReportFilters; vendorId: string };

function totalsOf(list: readonly PurchaseReturnReportRowResponse[]) {
  return ({ quantity: sumOf(list, (row) => row.quantity), amount: sumOf(list, (row) => row.amountAmount), documents: new Set(list.map((row) => row.documentId)).size });
}

// Purchase Return Report: every size returned to a vendor in the time chosen (one row per size of a return), newest first, with the vendor, the store, the quantity
// and its value at cost. Narrow it to one vendor or one store.
export function PurchaseReturnReportPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const [vendor, setVendor] = useState<VendorLookupItemResponse | null>(null);
  const [shown, setShown] = useState<Shown>();
  const report = useApiQuery<PurchaseReturnReportResponse>(ApiEndpoints.purchaseReturns.report, {
    query: shown ? { fromDate: shown.filters.fromDate, toDate: shown.filters.toDate, storeId: shown.filters.storeId || undefined, vendorId: shown.vendorId || undefined, ...productFilterQuery(shown.filters) } : {},
    enabled: shown !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = shown?.filters.storeId === "";

  const totals = useMemo(() => totalsOf(rows), [rows]);
  const search = useReportSearch(rows);
  const tableTotals = useMemo(() => totalsOf(search.visibleRows), [search.visibleRows]);
  const byVendor = useMemo<ChartPoint[]>(() => {
    const sums = new Map<string, ChartPoint>();
    for (const row of rows) {
      const current = sums.get(row.vendorId);
      sums.set(row.vendorId, { key: row.vendorId, label: row.vendorName, first: (current?.first ?? 0) + row.amountAmount });
    }
    return [...sums.values()].sort((first, second) => second.first - first.first).slice(0, 10);
  }, [rows]);

  const columns = useMemo<DataGridColumn<PurchaseReturnReportRowResponse>[]>(
    () => [
      { key: "documentNumber", header: translateMessage("purchaseReturn.report.column.number"), render: (row) => row.documentNumber },
      { key: "returnDate", header: translateMessage("purchaseReturn.report.column.date"), render: (row) => <span dir="ltr">{row.returnDate}</span> },
      { key: "vendorName", header: translateMessage("purchaseReturn.report.column.vendor"), render: (row) => row.vendorName },
      { key: "vendorReference", header: translateMessage("purchaseReturn.report.column.reference"), isSecondary: true, render: (row) => row.vendorReference ?? "" },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: PurchaseReturnReportRowResponse) => row.storeName }] : []),
      { key: "productName", header: translateMessage("reports.column.product"), render: (row) => row.productName },
      { key: "productCode", header: translateMessage("reports.column.code"), isSecondary: true, render: (row) => <span dir="ltr">{row.productCode}</span> },
      { key: "sizeCode", header: translateMessage("inventory.column.size"), render: (row) => row.sizeCode },
      { key: "quantity", header: translateMessage("inventory.column.quantity"), alignment: "end", render: (row) => formatQuantity(row.quantity), totalCell: formatQuantity(tableTotals.quantity) },
      { key: "unitCostAmount", header: translateMessage("purchaseReturn.column.unitCost"), alignment: "end", isSecondary: true, render: (row) => money(row.unitCostAmount) },
      { key: "amountAmount", header: translateMessage("purchaseReturn.column.amount"), alignment: "end", render: (row) => money(row.amountAmount), totalCell: money(tableTotals.amount) },
    ],
    [isStoreShown, tableTotals, translateMessage],
  );

  const series: ChartSeries = { key: "first", name: translateMessage("purchaseReturn.column.amount"), colorVariable: "--viz-1" };
  const title = translateMessage("purchaseReturn.report.title");

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("purchaseReturn.report.subtitle")} />
      <InventoryReportFilterBar
        onShow={(filters) => setShown({ filters, vendorId: vendor?.id ?? "" })}
        extraFields={
          <div className="sm:col-span-2">
            <VendorPicker name="purchaseReturnReportVendor" label={translateMessage("purchaseReturn.report.vendor")} vendor={vendor} onVendorChange={setVendor} />
          </div>
        }
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.PURCHASE_RETURN_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.PURCHASE_RETURN_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="purchase-returns.csv"
                  loadTable={async () => ({
                    headers: ["Return no", "Date", "Vendor", "Reference", "Store", "Product", "Code", "Size", "Quantity", "Cost", "Amount"],
                    rows: rows.map((row) => [row.documentNumber, row.returnDate, row.vendorName, row.vendorReference ?? "", row.storeName, row.productName, row.productCode, row.sizeCode, row.quantity, row.unitCostAmount, row.amountAmount]),
                  })}
                />
              )}
            </>
          )
        }
      />
      {shown && (
        <>
          <PrintedReportHeading title={title} />
          {report.data?.isTruncated && <InlineNotice tone={ToneNames.warning}>{translateMessage("reports.common.truncated", { count: ROW_LIMIT_SHOWN })}</InlineNotice>}
          {rows.length > 0 && (
            <>
              <StatTiles>
                <StatTile label={translateMessage("purchaseReturn.report.tile.documents")} value={formatQuantity(totals.documents)} />
                <StatTile label={translateMessage("purchaseReturn.report.tile.pieces")} value={formatQuantity(totals.quantity)} />
                <StatTile label={translateMessage("purchaseReturn.report.tile.amount")} value={money(totals.amount)} />
              </StatTiles>
              <ChartCard title={translateMessage("purchaseReturn.report.chart.byVendor")}>
                <RankedBars points={byVendor} series={series} title={translateMessage("purchaseReturn.report.chart.byVendor")} formatValue={money} />
              </ChartCard>
            </>
          )}
          {search.searchBar}
          <SectionCard isPadded={false}>
            <DataGridTable
              rows={search.visibleRows}
              columns={columns}
              getRowKey={(row) => `${row.documentId}-${row.productCode}-${row.sizeCode}`}
              caption={title}
              isLoading={report.status === "loading"}
              errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("reports.common.failed")) : undefined}
              emptyTitle={translateMessage(search.isSearching ? "dataGrid.noRowsMatchingSearch" : "reports.common.empty")}
              showTotalsRow
              totalsRowLabel={translateMessage("reports.common.totals")}
            />
          </SectionCard>
        </>
      )}
    </div>
  );
}
