"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { FilterToolbar } from "@/components/data/FilterToolbar";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { TextInputField } from "@/components/forms/TextInputField";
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
import { ReportStoreSelect } from "@/features/accounting/components/ReportStoreSelect";
import { CatalogueFilterFields } from "@/features/catalogue/components/CatalogueFilterFields";
import { ExportCsvButton } from "@/features/catalogue/components/ExportCsvButton";
import { useCatalogueLookups } from "@/features/catalogue/hooks/useCatalogueLookups";
import type { ProductListFilterValues } from "@/features/catalogue/types/catalogueTypes";
import { ChartCard, ColumnChart, RankedBars, StatTile, StatTiles, type ChartSeries } from "../components/ReportCharts";
import { averagePriceOf, formatMargin, largestPoints, marginPercentOf, sumOf, totalsByKey, type ChartPoint } from "../logic/reportFigures";
import type { StockAgingResponse, StockAgingRowResponse } from "../types/businessReportTypes";

type Shown = { storeId: string; categoryId?: string; brandId?: string; seasonId?: string; genderId?: string; asOfDate?: string };

const buckets = [
  ["piecesUpTo30", "reports.aging.bucket.first"],
  ["pieces31To60", "reports.aging.bucket.second"],
  ["pieces61To90", "reports.aging.bucket.third"],
  ["pieces91To180", "reports.aging.bucket.fourth"],
  ["piecesOver180", "reports.aging.bucket.oldest"],
] as const;
const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;

const formatAverage = (amount: number | null) => (amount === null ? "" : formatWholeRupees(amount));

function totalsOf(list: readonly StockAgingRowResponse[]) {
  return {
    pieces: sumOf(list, (row) => row.pieceCount),
    over90: sumOf(list, (row) => row.pieces91To180 + row.piecesOver180),
    cost: sumOf(list, (row) => row.costValueAmount),
    sale: sumOf(list, (row) => row.saleValueAmount),
    oldCost: sumOf(list, (row) => row.costValueOver90Amount),
  };
}

// Stock Aging: the pieces in hand of each product and store, split by how long ago they arrived there. The charts show the pieces in each age and the
// products with the most money in stock older than 90 days: what to discount or move first.
export function StockAgingPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const lookups = useCatalogueLookups();
  const [storeId, setStoreId] = useState("");
  const [filter, setFilter] = useState<ProductListFilterValues>({});
  const [asOfDate, setAsOfDate] = useState("");
  const [shown, setShown] = useState<Shown>();
  const report = useApiQuery<StockAgingResponse>(ApiEndpoints.businessReports.stockAging, {
    query: shown ? { ...shown, storeId: shown.storeId || undefined } : {},
    enabled: shown !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = shown?.storeId === "";

  const totals = useMemo(() => totalsOf(rows), [rows]);
  const search = useReportSearch(rows);
  const tableTotals = useMemo(() => totalsOf(search.visibleRows), [search.visibleRows]);
  const agePoints = useMemo<ChartPoint[]>(() => buckets.map(([field, labelKey]) => ({ key: field, label: translateMessage(labelKey), first: sumOf(rows, (row) => row[field]) })), [rows, translateMessage]);
  const oldPoints = useMemo(
    () => largestPoints(totalsByKey(rows, (row) => row.productId, (row) => row.productName, (row) => row.costValueOver90Amount), 10),
    [rows],
  );

  const columns = useMemo<DataGridColumn<StockAgingRowResponse>[]>(
    () => [
      { key: "productName", header: translateMessage("reports.column.product"), render: (row) => row.productName },
      { key: "productCode", header: translateMessage("reports.column.code"), isSecondary: true, render: (row) => <span dir="ltr">{row.productCode}</span> },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: StockAgingRowResponse) => row.storeName }] : []),
      { key: "sizes", header: translateMessage("reports.aging.column.sizes"), render: (row) => <span dir="ltr">{row.sizes}</span> },
      { key: "pieceCount", header: translateMessage("reports.column.pieces"), alignment: "end", render: (row) => formatQuantity(row.pieceCount), totalCell: formatQuantity(tableTotals.pieces) },
      { key: "oldestDays", header: translateMessage("reports.aging.column.oldest"), alignment: "end", render: (row) => row.oldestDays },
      { key: "averagePrice", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (row) => formatAverage(averagePriceOf(row.costValueAmount, row.pieceCount)), sortValue: (row) => averagePriceOf(row.costValueAmount, row.pieceCount), totalCell: formatAverage(averagePriceOf(tableTotals.cost, tableTotals.pieces)) },
      { key: "costValueAmount", header: translateMessage("reports.column.costValue"), alignment: "end", isSecondary: true, render: (row) => money(row.costValueAmount), totalCell: money(tableTotals.cost) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", render: (row) => formatMargin(marginPercentOf(row.saleValueAmount, row.costValueAmount)), sortValue: (row) => marginPercentOf(row.saleValueAmount, row.costValueAmount), totalCell: formatMargin(marginPercentOf(tableTotals.sale, tableTotals.cost)) },
    ],
    [isStoreShown, tableTotals, translateMessage],
  );

  function handleSubmit() {
    setShown({ storeId, categoryId: filter.categoryId, brandId: filter.brandId, seasonId: filter.seasonId, genderId: filter.genderId, asOfDate: asOfDate || undefined });
    return true;
  }

  const title = translateMessage("reports.aging.title");
  const ageTitle = translateMessage("reports.aging.chart.byAge");
  const oldTitle = translateMessage("reports.aging.chart.oldest");
  const piecesSeries: ChartSeries = { key: "first", name: translateMessage("reports.column.pieces"), colorVariable: "--viz-1" };
  const costSeries: ChartSeries = { key: "first", name: translateMessage("reports.series.costValue"), colorVariable: "--viz-1" };

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.aging.subtitle")} />
      <FilterToolbar
        isNothingShownYet={shown === undefined}
        submitLabel={translateMessage("reports.aging.show")}
        onSubmit={handleSubmit}
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.AGING_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.AGING_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="stock-aging.csv"
                  loadTable={async () => ({
                    headers: ["Product", "Code", "Store", "Sizes", "Pieces", "Oldest days", "Average price", "Value at cost", "Margin %"],
                    rows: rows.map((row) => [row.productName, row.productCode, row.storeName, row.sizes, row.pieceCount, row.oldestDays, averagePriceOf(row.costValueAmount, row.pieceCount) ?? "", row.costValueAmount, marginPercentOf(row.saleValueAmount, row.costValueAmount) ?? ""]),
                  })}
                />
              )}
            </>
          )
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <ReportStoreSelect name="stock-aging-store" storeId={storeId} onStoreIdChange={setStoreId} />
            <TextInputField label={translateMessage("reports.aging.asOfDate")} name="stock-aging-as-of" type="date" dir="ltr" value={asOfDate} onChange={(event) => setAsOfDate(event.target.value)} />
          </div>
          <CatalogueFilterFields fields={["categoryId", "brandId", "seasonId", "genderId"]} values={filter} onChange={setFilter} lookups={lookups} isInDialog />
        </div>
      </FilterToolbar>
      {shown && (
        <>
          <PrintedReportHeading title={shown.asOfDate ? `${title} (${shown.asOfDate})` : title} />
          {report.data?.isTruncated && <InlineNotice tone={ToneNames.warning}>{translateMessage("reports.common.truncated", { count: ROW_LIMIT_SHOWN })}</InlineNotice>}
          {rows.length > 0 && (
            <>
              <StatTiles>
                <StatTile label={translateMessage("reports.tile.pieces")} value={formatQuantity(totals.pieces)} />
                <StatTile label={translateMessage("reports.tile.costValue")} value={money(totals.cost)} />
                <StatTile label={translateMessage("reports.aging.tile.oldPieces")} value={formatQuantity(totals.over90)} />
                <StatTile label={translateMessage("reports.aging.tile.oldValue")} value={money(totals.oldCost)} />
              </StatTiles>
              <ChartCard title={ageTitle}>
                <ColumnChart points={agePoints} series={[piecesSeries]} title={ageTitle} formatValue={formatQuantity} />
              </ChartCard>
              {oldPoints.length > 0 && (
                <ChartCard title={oldTitle}>
                  <RankedBars points={oldPoints} series={costSeries} title={oldTitle} formatValue={money} />
                </ChartCard>
              )}
            </>
          )}
          {search.searchBar}
          <SectionCard isPadded={false}>
            <DataGridTable
              rows={search.visibleRows}
              columns={columns}
              getRowKey={(row) => `${row.productId}-${row.storeId}`}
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
