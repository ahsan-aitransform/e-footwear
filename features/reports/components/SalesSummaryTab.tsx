"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { FormField } from "@/components/forms/FormField";
import { NativeSelect } from "@/components/forms/NativeSelect";
import { SectionCard } from "@/components/layout/SectionCard";
import { useReportSearch } from "@/components/data/useReportSearch";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { ChartCard, ColumnChart, RankedBars, StatTile, StatTiles, type ChartSeries } from "./ReportCharts";
import { SalesReportActions } from "./SalesReportActions";
import { averageBillOf, formatMargin, marginPercentOf, periodLabelOf, profitOf, salesPerPeriod, salesPerStore, sumOf } from "../logic/reportFigures";
import type { SalesGroupByCode, SalesReportQuery, SalesSummaryResponse, SalesSummaryRowResponse } from "../types/businessReportTypes";

const groupByCodes: readonly SalesGroupByCode[] = ["DAY", "WEEK", "MONTH"];
const groupMessageKeys = { DAY: "reports.salesSummary.group.day", WEEK: "reports.salesSummary.group.week", MONTH: "reports.salesSummary.group.month" } as const;
const money = (amount: number) => formatWholeRupees(amount);

function totalsOf(list: readonly SalesSummaryRowResponse[]) {
  const net = sumOf(list, (row) => row.netSalesAmount);
  const cost = sumOf(list, (row) => row.costAmount);
  const invoices = sumOf(list, (row) => row.invoiceCount);
  return { net, cost, invoices, profit: profitOf(net, cost), margin: marginPercentOf(net, cost), gross: sumOf(list, (row) => row.grossAmount), discount: sumOf(list, (row) => row.discountAmount), returns: sumOf(list, (row) => row.returnAmount) };
}

// The Summary tab: what the posted bills came to, by day, week or month and by store. Charts show the net sales and profit over the periods and, for all
// stores, the net sales of each store.
export function SalesSummaryTab({ query }: { query: SalesReportQuery }) {
  const { translateMessage, languageCode } = useTranslation();
  const [groupBy, setGroupBy] = useState<SalesGroupByCode>("DAY");
  const report = useApiQuery<SalesSummaryResponse>(ApiEndpoints.businessReports.salesSummary, { query: { ...query, groupBy } });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = !query.storeId;

  const totals = useMemo(() => totalsOf(rows), [rows]);
  const search = useReportSearch(rows);
  const tableTotals = useMemo(() => totalsOf(search.visibleRows), [search.visibleRows]);

  const periodLabel = (periodStart: string) => periodLabelOf(periodStart, groupBy, languageCode, (date) => translateMessage("reports.salesSummary.weekOf", { date }));
  const overTime = useMemo(() => salesPerPeriod(rows, periodLabel), [rows, groupBy, languageCode]); // eslint-disable-line react-hooks/exhaustive-deps
  const byStore = useMemo(() => salesPerStore(rows), [rows]);

  const columns = useMemo<DataGridColumn<SalesSummaryRowResponse>[]>(
    () => [
      { key: "periodStart", header: translateMessage("reports.column.period"), render: (row) => <span dir="ltr">{periodLabel(row.periodStart)}</span>, sortValue: (row) => row.periodStart },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: SalesSummaryRowResponse) => row.storeName }] : []),
      { key: "invoiceCount", header: translateMessage("reports.column.invoices"), alignment: "end", render: (row) => row.invoiceCount, totalCell: tableTotals.invoices },
      { key: "grossAmount", header: translateMessage("reports.column.gross"), alignment: "end", render: (row) => money(row.grossAmount), totalCell: money(tableTotals.gross) },
      { key: "discountAmount", header: translateMessage("reports.column.discount"), alignment: "end", isSecondary: true, render: (row) => money(row.discountAmount), totalCell: money(tableTotals.discount) },
      { key: "returnAmount", header: translateMessage("reports.column.returns"), alignment: "end", isSecondary: true, render: (row) => money(row.returnAmount), totalCell: money(tableTotals.returns) },
      { key: "netSalesAmount", header: translateMessage("reports.column.netSales"), alignment: "end", render: (row) => money(row.netSalesAmount), totalCell: money(tableTotals.net) },
      { key: "costAmount", header: translateMessage("reports.column.cost"), alignment: "end", isSecondary: true, render: (row) => money(row.costAmount), totalCell: money(tableTotals.cost) },
      { key: "profit", header: translateMessage("reports.column.profit"), alignment: "end", render: (row) => money(profitOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => profitOf(row.netSalesAmount, row.costAmount), totalCell: money(tableTotals.profit) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", isSecondary: true, render: (row) => formatMargin(marginPercentOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => marginPercentOf(row.netSalesAmount, row.costAmount), totalCell: formatMargin(tableTotals.margin) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isStoreShown, tableTotals, translateMessage, groupBy, languageCode],
  );

  const netSeries: ChartSeries = { key: "first", name: translateMessage("reports.series.netSales"), colorVariable: "--viz-1" };
  const profitSeries: ChartSeries = { key: "second", name: translateMessage("reports.series.profit"), colorVariable: "--viz-2" };
  const title = translateMessage("reports.sales.tab.summary");

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="print:hidden">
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
        </div>
        {report.data && (
          <SalesReportActions
            fileName="sales-summary.csv"
            table={() => ({
              headers: ["Period", "Store", "Bills", "Gross", "Discount", "Returns", "Net sales", "Cost", "Profit", "Margin %"],
              rows: rows.map((row) => [row.periodStart, row.storeName, row.invoiceCount, row.grossAmount, row.discountAmount, row.returnAmount, row.netSalesAmount, row.costAmount, profitOf(row.netSalesAmount, row.costAmount), marginPercentOf(row.netSalesAmount, row.costAmount) ?? ""]),
            })}
          />
        )}
      </div>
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
      {search.searchBar}
      <SectionCard isPadded={false}>
        <DataGridTable
          rows={search.visibleRows}
          columns={columns}
          getRowKey={(row) => `${row.periodStart}-${row.storeId}`}
          caption={title}
          isLoading={report.status === "loading"}
          errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("reports.common.failed")) : undefined}
          emptyTitle={translateMessage(search.isSearching ? "dataGrid.noRowsMatchingSearch" : "reports.common.empty")}
          showTotalsRow
          totalsRowLabel={translateMessage("reports.common.totals")}
        />
      </SectionCard>
    </>
  );
}
