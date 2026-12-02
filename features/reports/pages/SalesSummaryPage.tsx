"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { FormField } from "@/components/forms/FormField";
import { NativeSelect } from "@/components/forms/NativeSelect";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { PrintButton, PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { ExportCsvButton } from "@/features/catalogue/components/ExportCsvButton";
import { InventoryReportFilterBar, type InventoryReportFilters } from "@/features/inventory/components/InventoryReportFilterBar";
import { ChartCard, ColumnChart, RankedBars, StatTile, StatTiles, type ChartSeries } from "../components/ReportCharts";
import { averageBillOf, formatMargin, marginPercentOf, periodLabelOf, profitOf, salesPerPeriod, salesPerStore, sumOf } from "../logic/reportFigures";
import type { SalesGroupByCode, SalesSummaryResponse, SalesSummaryRowResponse } from "../types/businessReportTypes";

type Shown = { filters: InventoryReportFilters; groupBy: SalesGroupByCode };

const groupByCodes: readonly SalesGroupByCode[] = ["DAY", "WEEK", "MONTH"];
const groupMessageKeys = { DAY: "reports.salesSummary.group.day", WEEK: "reports.salesSummary.group.week", MONTH: "reports.salesSummary.group.month" } as const;
const money = (amount: number) => formatWholeRupees(amount);

// Sales Summary: what the posted bills of the time chosen came to, by day, week or month and by store: bills, gross, discount, returns, net sales, cost,
// profit, margin and the average bill. Charts show the net sales and profit over the periods and, for all stores, the net sales of each store.
export function SalesSummaryPage() {
  const { translateMessage, languageCode } = useTranslation();
  const { hasPermission } = usePermissions();
  const [groupBy, setGroupBy] = useState<SalesGroupByCode>("DAY");
  const [shown, setShown] = useState<Shown>();
  const report = useApiQuery<SalesSummaryResponse>(ApiEndpoints.businessReports.salesSummary, {
    query: shown ? { ...shown.filters, storeId: shown.filters.storeId || undefined, groupBy: shown.groupBy } : {},
    enabled: shown !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = shown?.filters.storeId === "";

  const totals = useMemo(() => {
    const net = sumOf(rows, (row) => row.netSalesAmount);
    const cost = sumOf(rows, (row) => row.costAmount);
    const invoices = sumOf(rows, (row) => row.invoiceCount);
    return { net, cost, invoices, profit: profitOf(net, cost), margin: marginPercentOf(net, cost), gross: sumOf(rows, (row) => row.grossAmount), discount: sumOf(rows, (row) => row.discountAmount), returns: sumOf(rows, (row) => row.returnAmount) };
  }, [rows]);

  const periodLabel = (periodStart: string) => periodLabelOf(periodStart, shown?.groupBy ?? "DAY", languageCode, (date) => translateMessage("reports.salesSummary.weekOf", { date }));
  const overTime = useMemo(() => salesPerPeriod(rows, periodLabel), [rows, shown?.groupBy, languageCode]); // eslint-disable-line react-hooks/exhaustive-deps
  const byStore = useMemo(() => salesPerStore(rows), [rows]);

  const columns = useMemo<DataGridColumn<SalesSummaryRowResponse>[]>(
    () => [
      { key: "periodStart", header: translateMessage("reports.column.period"), render: (row) => <span dir="ltr">{periodLabel(row.periodStart)}</span>, sortValue: (row) => row.periodStart },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: SalesSummaryRowResponse) => row.storeName }] : []),
      { key: "invoiceCount", header: translateMessage("reports.column.invoices"), alignment: "end", render: (row) => row.invoiceCount, totalCell: totals.invoices },
      { key: "grossAmount", header: translateMessage("reports.column.gross"), alignment: "end", render: (row) => money(row.grossAmount), totalCell: money(totals.gross) },
      { key: "discountAmount", header: translateMessage("reports.column.discount"), alignment: "end", isSecondary: true, render: (row) => money(row.discountAmount), totalCell: money(totals.discount) },
      { key: "returnAmount", header: translateMessage("reports.column.returns"), alignment: "end", isSecondary: true, render: (row) => money(row.returnAmount), totalCell: money(totals.returns) },
      { key: "netSalesAmount", header: translateMessage("reports.column.netSales"), alignment: "end", render: (row) => money(row.netSalesAmount), totalCell: money(totals.net) },
      { key: "costAmount", header: translateMessage("reports.column.cost"), alignment: "end", isSecondary: true, render: (row) => money(row.costAmount), totalCell: money(totals.cost) },
      { key: "profit", header: translateMessage("reports.column.profit"), alignment: "end", render: (row) => money(profitOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => profitOf(row.netSalesAmount, row.costAmount), totalCell: money(totals.profit) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", isSecondary: true, render: (row) => formatMargin(marginPercentOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => marginPercentOf(row.netSalesAmount, row.costAmount), totalCell: formatMargin(totals.margin) },
      { key: "averageBill", header: translateMessage("reports.column.averageBill"), alignment: "end", isSecondary: true, render: (row) => money(averageBillOf(row.netSalesAmount, row.invoiceCount)), sortValue: (row) => averageBillOf(row.netSalesAmount, row.invoiceCount), totalCell: money(averageBillOf(totals.net, totals.invoices)) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isStoreShown, totals, translateMessage, shown?.groupBy, languageCode],
  );

  const netSeries: ChartSeries = { key: "first", name: translateMessage("reports.series.netSales"), colorVariable: "--viz-1" };
  const profitSeries: ChartSeries = { key: "second", name: translateMessage("reports.series.profit"), colorVariable: "--viz-2" };
  const title = translateMessage("reports.salesSummary.title");

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.salesSummary.subtitle")} />
      <InventoryReportFilterBar
        onShow={(filters) => setShown({ filters, groupBy })}
        extraFields={
          <FormField label={translateMessage("reports.salesSummary.groupBy")} name="sales-summary-group-by">
            {(controlProps) => (
              <NativeSelect {...controlProps} value={groupBy} onChange={(event) => setGroupBy(event.target.value as SalesGroupByCode)}>
                {groupByCodes.map((code) => (
                  <option key={code} value={code}>
                    {translateMessage(groupMessageKeys[code])}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
        }
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.SALE_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.SALE_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="sales-summary.csv"
                  loadTable={async () => ({
                    headers: ["Period", "Store", "Bills", "Gross", "Discount", "Returns", "Net sales", "Cost", "Profit", "Margin %", "Average bill"],
                    rows: rows.map((row) => [row.periodStart, row.storeName, row.invoiceCount, row.grossAmount, row.discountAmount, row.returnAmount, row.netSalesAmount, row.costAmount, profitOf(row.netSalesAmount, row.costAmount), marginPercentOf(row.netSalesAmount, row.costAmount) ?? "", averageBillOf(row.netSalesAmount, row.invoiceCount)]),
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
          {rows.length > 0 && (
            <>
              <StatTiles>
                <StatTile label={translateMessage("reports.tile.netSales")} value={money(totals.net)} />
                <StatTile label={translateMessage("reports.tile.profit")} value={money(totals.profit)} />
                <StatTile label={translateMessage("reports.tile.margin")} value={formatMargin(totals.margin) || "-"} />
                <StatTile label={translateMessage("reports.tile.averageBill")} value={money(averageBillOf(totals.net, totals.invoices))} />
              </StatTiles>
              <ChartCard title={translateMessage("reports.salesSummary.chart.overTime")}>
                <ColumnChart points={overTime} series={[netSeries, profitSeries]} title={translateMessage("reports.salesSummary.chart.overTime")} formatValue={money} />
              </ChartCard>
              {isStoreShown && byStore.length > 1 && (
                <ChartCard title={translateMessage("reports.salesSummary.chart.byStore")}>
                  <RankedBars points={byStore} series={netSeries} title={translateMessage("reports.salesSummary.chart.byStore")} formatValue={money} />
                </ChartCard>
              )}
            </>
          )}
          <SectionCard isPadded={false}>
            <DataGridTable
              rows={rows}
              columns={columns}
              getRowKey={(row) => `${row.periodStart}-${row.storeId}`}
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
