"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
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
import { ChartCard, RankedBars, StatTile, StatTiles, type ChartSeries } from "../components/ReportCharts";
import { formatMargin, marginPercentOf, profitOf, sumOf, type ChartPoint } from "../logic/reportFigures";
import type { SalesByProductResponse, SalesByProductRowResponse } from "../types/businessReportTypes";

const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;

// Sales by Product: for the time chosen, what each product sold, what came back, and what it earned, best seller first; for all stores each store has its own row.
// The chart ranks the ten best sellers over every store asked for.
export function SalesByProductPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const [filters, setFilters] = useState<InventoryReportFilters>();
  const report = useApiQuery<SalesByProductResponse>(ApiEndpoints.businessReports.salesByProduct, {
    query: filters ? { ...filters, storeId: filters.storeId || undefined } : {},
    enabled: filters !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = filters?.storeId === "";

  const totals = useMemo(() => {
    const net = sumOf(rows, (row) => row.netSalesAmount);
    const cost = sumOf(rows, (row) => row.costAmount);
    return { net, cost, profit: profitOf(net, cost), margin: marginPercentOf(net, cost), sold: sumOf(rows, (row) => row.quantitySold), returned: sumOf(rows, (row) => row.quantityReturned) };
  }, [rows]);
  const topPoints = useMemo<ChartPoint[]>(
    () => (report.data?.topProducts ?? []).map((product) => ({ key: product.productId, label: product.productName, first: product.netSalesAmount })),
    [report.data],
  );

  const columns = useMemo<DataGridColumn<SalesByProductRowResponse>[]>(
    () => [
      { key: "productName", header: translateMessage("reports.column.product"), render: (row) => row.productName },
      { key: "productCode", header: translateMessage("reports.column.code"), isSecondary: true, render: (row) => <span dir="ltr">{row.productCode}</span> },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: SalesByProductRowResponse) => row.storeName }] : []),
      { key: "quantitySold", header: translateMessage("reports.column.sold"), alignment: "end", render: (row) => formatQuantity(row.quantitySold), totalCell: formatQuantity(totals.sold) },
      { key: "quantityReturned", header: translateMessage("reports.column.returned"), alignment: "end", isSecondary: true, render: (row) => formatQuantity(row.quantityReturned), totalCell: formatQuantity(totals.returned) },
      { key: "netQuantity", header: translateMessage("reports.column.netQuantity"), alignment: "end", render: (row) => formatQuantity(row.quantitySold - row.quantityReturned), sortValue: (row) => row.quantitySold - row.quantityReturned, totalCell: formatQuantity(totals.sold - totals.returned) },
      { key: "netSalesAmount", header: translateMessage("reports.column.netSales"), alignment: "end", render: (row) => money(row.netSalesAmount), totalCell: money(totals.net) },
      { key: "costAmount", header: translateMessage("reports.column.cost"), alignment: "end", isSecondary: true, render: (row) => money(row.costAmount), totalCell: money(totals.cost) },
      { key: "profit", header: translateMessage("reports.column.profit"), alignment: "end", render: (row) => money(profitOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => profitOf(row.netSalesAmount, row.costAmount), totalCell: money(totals.profit) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", isSecondary: true, render: (row) => formatMargin(marginPercentOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => marginPercentOf(row.netSalesAmount, row.costAmount), totalCell: formatMargin(totals.margin) },
    ],
    [isStoreShown, totals, translateMessage],
  );

  const netSeries: ChartSeries = { key: "first", name: translateMessage("reports.series.netSales"), colorVariable: "--viz-1" };
  const title = translateMessage("reports.salesByProduct.title");

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.salesByProduct.subtitle")} />
      <InventoryReportFilterBar
        onShow={setFilters}
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.PRODUCT_PERFORMANCE_BY_STORE_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.PRODUCT_PERFORMANCE_BY_STORE_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="sales-by-product.csv"
                  loadTable={async () => ({
                    headers: ["Product", "Code", "Store", "Sold", "Returned", "Net pieces", "Net sales", "Cost", "Profit", "Margin %"],
                    rows: rows.map((row) => [row.productName, row.productCode, row.storeName, row.quantitySold, row.quantityReturned, row.quantitySold - row.quantityReturned, row.netSalesAmount, row.costAmount, profitOf(row.netSalesAmount, row.costAmount), marginPercentOf(row.netSalesAmount, row.costAmount) ?? ""]),
                  })}
                />
              )}
            </>
          )
        }
      />
      {filters && (
        <>
          <PrintedReportHeading title={title} />
          {report.data?.isTruncated && <InlineNotice tone={ToneNames.warning}>{translateMessage("reports.common.truncated", { count: ROW_LIMIT_SHOWN })}</InlineNotice>}
          {rows.length > 0 && (
            <>
              <StatTiles>
                <StatTile label={translateMessage("reports.tile.netSales")} value={money(totals.net)} />
                <StatTile label={translateMessage("reports.tile.profit")} value={money(totals.profit)} />
                <StatTile label={translateMessage("reports.tile.margin")} value={formatMargin(totals.margin) || "-"} />
                <StatTile label={translateMessage("reports.tile.piecesSold")} value={formatQuantity(totals.sold - totals.returned)} />
              </StatTiles>
              <ChartCard title={translateMessage("reports.salesByProduct.chart.top")}>
                <RankedBars points={topPoints} series={netSeries} title={translateMessage("reports.salesByProduct.chart.top")} formatValue={money} />
              </ChartCard>
            </>
          )}
          <SectionCard isPadded={false}>
            <DataGridTable
              rows={rows}
              columns={columns}
              getRowKey={(row) => `${row.productId}-${row.storeId}`}
              caption={title}
              isLoading={report.status === "loading"}
              errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("reports.common.failed")) : undefined}
              emptyTitle={translateMessage("reports.common.empty")}
              showTotalsRow
              totalsRowLabel={translateMessage("reports.common.totals")}
            />
          </SectionCard>
        </>
      )}
    </div>
  );
}
