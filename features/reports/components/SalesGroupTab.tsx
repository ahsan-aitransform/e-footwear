"use client";

import { useMemo } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { SectionCard } from "@/components/layout/SectionCard";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { formatMargin, marginPercentOf, profitOf, sumOf, type ChartPoint } from "../logic/reportFigures";
import type { SalesByGroupResponse, SalesByGroupRowResponse, SalesDimensionCode, SalesReportQuery } from "../types/businessReportTypes";
import { ChartCard, RankedBars, StatTile, StatTiles, type ChartSeries } from "./ReportCharts";
import { SalesReportActions } from "./SalesReportActions";

const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;

// A grouped tab (product, vendor, category, gender, season or salesman): what each sold, what came back and what it earned, best first; for all stores each
// store has its own row. The chart ranks the ten best over every store asked for.
export function SalesGroupTab({ query, dimension, dimensionName }: { query: SalesReportQuery; dimension: SalesDimensionCode; dimensionName: string }) {
  const { translateMessage } = useTranslation();
  const report = useApiQuery<SalesByGroupResponse>(ApiEndpoints.businessReports.salesByGroup, { query: { ...query, dimension } });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = !query.storeId;
  const isProduct = dimension === "PRODUCT";

  const totals = useMemo(() => {
    const net = sumOf(rows, (row) => row.netSalesAmount);
    const cost = sumOf(rows, (row) => row.costAmount);
    return { net, cost, profit: profitOf(net, cost), margin: marginPercentOf(net, cost), sold: sumOf(rows, (row) => row.quantitySold), returned: sumOf(rows, (row) => row.quantityReturned) };
  }, [rows]);
  const topPoints = useMemo<ChartPoint[]>(
    () => (report.data?.topGroups ?? []).map((group) => ({ key: group.groupKey, label: group.groupName, first: group.netSalesAmount })),
    [report.data],
  );

  const columns = useMemo<DataGridColumn<SalesByGroupRowResponse>[]>(
    () => [
      { key: "groupName", header: dimensionName, render: (row) => row.groupName },
      ...(isProduct ? [{ key: "groupCode", header: translateMessage("reports.column.code"), isSecondary: true, render: (row: SalesByGroupRowResponse) => <span dir="ltr">{row.groupCode}</span> }] : []),
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: SalesByGroupRowResponse) => row.storeName }] : []),
      { key: "quantitySold", header: translateMessage("reports.column.sold"), alignment: "end", render: (row) => formatQuantity(row.quantitySold), totalCell: formatQuantity(totals.sold) },
      { key: "quantityReturned", header: translateMessage("reports.column.returned"), alignment: "end", isSecondary: true, render: (row) => formatQuantity(row.quantityReturned), totalCell: formatQuantity(totals.returned) },
      { key: "netQuantity", header: translateMessage("reports.column.netQuantity"), alignment: "end", render: (row) => formatQuantity(row.quantitySold - row.quantityReturned), sortValue: (row) => row.quantitySold - row.quantityReturned, totalCell: formatQuantity(totals.sold - totals.returned) },
      { key: "netSalesAmount", header: translateMessage("reports.column.netSales"), alignment: "end", render: (row) => money(row.netSalesAmount), totalCell: money(totals.net) },
      { key: "costAmount", header: translateMessage("reports.column.cost"), alignment: "end", isSecondary: true, render: (row) => money(row.costAmount), totalCell: money(totals.cost) },
      { key: "profit", header: translateMessage("reports.column.profit"), alignment: "end", render: (row) => money(profitOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => profitOf(row.netSalesAmount, row.costAmount), totalCell: money(totals.profit) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", isSecondary: true, render: (row) => formatMargin(marginPercentOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => marginPercentOf(row.netSalesAmount, row.costAmount), totalCell: formatMargin(totals.margin) },
    ],
    [isStoreShown, isProduct, dimensionName, totals, translateMessage],
  );

  const netSeries: ChartSeries = { key: "first", name: translateMessage("reports.series.netSales"), colorVariable: "--viz-1" };
  const chartTitle = translateMessage("reports.sales.chart.top", { group: dimensionName });

  return (
    <>
      {report.data && (
        <SalesReportActions
          fileName={`sales-by-${dimension.toLowerCase()}.csv`}
          table={() => ({
            headers: [dimensionName, "Code", "Store", "Sold", "Returned", "Net pieces", "Net sales", "Cost", "Profit", "Margin %"],
            rows: rows.map((row) => [row.groupName, row.groupCode, row.storeName, row.quantitySold, row.quantityReturned, row.quantitySold - row.quantityReturned, row.netSalesAmount, row.costAmount, profitOf(row.netSalesAmount, row.costAmount), marginPercentOf(row.netSalesAmount, row.costAmount) ?? ""]),
          })}
        />
      )}
      {report.data?.isTruncated && <InlineNotice tone={ToneNames.warning}>{translateMessage("reports.common.truncated", { count: ROW_LIMIT_SHOWN })}</InlineNotice>}
      {dimension === "VENDOR" && <p className="text-sm text-muted-foreground">{translateMessage("reports.sales.vendorNote")}</p>}
      {rows.length > 0 && (
        <>
          <StatTiles>
            <StatTile label={translateMessage("reports.tile.netSales")} value={money(totals.net)} />
            <StatTile label={translateMessage("reports.tile.profit")} value={money(totals.profit)} />
            <StatTile label={translateMessage("reports.tile.margin")} value={formatMargin(totals.margin) || "-"} />
            <StatTile label={translateMessage("reports.tile.piecesSold")} value={formatQuantity(totals.sold - totals.returned)} />
          </StatTiles>
          <ChartCard title={chartTitle}>
            <RankedBars points={topPoints} series={netSeries} title={chartTitle} formatValue={money} />
          </ChartCard>
        </>
      )}
      <SectionCard isPadded={false}>
        <DataGridTable
          rows={rows}
          columns={columns}
          getRowKey={(row) => `${row.groupKey}-${row.storeId}`}
          caption={dimensionName}
          isLoading={report.status === "loading"}
          errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("reports.common.failed")) : undefined}
          emptyTitle={translateMessage("reports.common.empty")}
          showTotalsRow
          totalsRowLabel={translateMessage("reports.common.totals")}
        />
      </SectionCard>
    </>
  );
}
