"use client";

import { useMemo, useState } from "react";
import { FilterToolbar } from "@/components/data/FilterToolbar";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { FormField } from "@/components/forms/FormField";
import { NativeSelect } from "@/components/forms/NativeSelect";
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
import { TransferFromStockPosition } from "../components/TransferFromStockPosition";
import { ChartCard, ColumnChart, StatTile, StatTiles, type ChartSeries } from "../components/ReportCharts";
import { averagePriceOf, formatMargin, marginPercentOf, stockPerGroup, stockPerStore, stockSizeTable, sumOf, type ChartPoint, type StockSizeRow } from "../logic/reportFigures";
import type { StockGroupByCode, StockPositionResponse, StockPositionRowResponse } from "../types/businessReportTypes";

type Shown = { storeId: string; categoryId?: string; brandId?: string; seasonId?: string; genderId?: string; groupBy: StockGroupByCode };

const groupByCodes: readonly StockGroupByCode[] = ["DETAIL", "STORE", "CATEGORY", "BRAND", "SEASON", "GENDER", "PRODUCT"];
const groupMessageKeys = {
  DETAIL: "reports.stockPosition.group.detail",
  STORE: "reports.stockPosition.group.store",
  CATEGORY: "reports.stockPosition.group.category",
  BRAND: "reports.stockPosition.group.brand",
  SEASON: "reports.stockPosition.group.season",
  GENDER: "reports.stockPosition.group.gender",
  PRODUCT: "reports.stockPosition.group.product",
} as const;
const money = (amount: number) => formatWholeRupees(amount);
const CHART_GROUP_COUNT = 12;
const ROW_LIMIT_SHOWN = 5000;

const formatAverage = (amount: number | null) => (amount === null ? "" : formatWholeRupees(amount));

function totalsOf(list: readonly { pieceCount: number; costValueAmount: number; saleValueAmount: number }[]) {
  return { pieces: sumOf(list, (row) => row.pieceCount), cost: sumOf(list, (row) => row.costValueAmount), sale: sumOf(list, (row) => row.saleValueAmount) };
}

// Stock Position: the stock in hand now, by product and size with a column per store, or grouped by store, category, brand, season, gender or product, worth at cost (what it was bought for) and at the sale price
// (what it sells for in its store). The charts show the groups with the most stock value and the value of each store.
export function StockPositionPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const lookups = useCatalogueLookups();
  const mayTransfer =
    hasPermission(PermissionCodes.INVOICE.STOCK_TRANSFER_MULTI.VIEW) &&
    hasPermission(PermissionCodes.INVOICE.STOCK_TRANSFER_MULTI.ADD) &&
    hasPermission(PermissionCodes.RESTRICTED_OPERATIONS.STOCK.TRANSFER_CREATE);
  const [storeId, setStoreId] = useState("");
  const [filter, setFilter] = useState<ProductListFilterValues>({});
  const [groupBy, setGroupBy] = useState<StockGroupByCode>("DETAIL");
  const [shown, setShown] = useState<Shown>();
  const report = useApiQuery<StockPositionResponse>(ApiEndpoints.businessReports.stockPosition, {
    query: shown ? { ...shown, storeId: shown.storeId || undefined } : {},
    enabled: shown !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isDetail = shown?.groupBy === "DETAIL";
  const isStoreShown = shown?.storeId === "" && shown.groupBy !== "STORE";
  const sizeTable = useMemo(() => stockSizeTable(isDetail ? rows : []), [isDetail, rows]);

  const totals = useMemo(() => totalsOf(rows), [rows]);
  const lineSearch = useReportSearch(sizeTable.lines);
  const lineTotals = useMemo(() => totalsOf(lineSearch.visibleRows), [lineSearch.visibleRows]);
  const rowSearch = useReportSearch(rows);
  const rowTotals = useMemo(() => totalsOf(rowSearch.visibleRows), [rowSearch.visibleRows]);
  const groupPoints = useMemo<ChartPoint[]>(
    () => stockPerGroup(rows).slice(0, CHART_GROUP_COUNT).map((group) => ({ key: group.key, label: group.label, first: group.saleValue, second: group.costValue })),
    [rows],
  );
  const storePoints = useMemo(() => stockPerStore(rows), [rows]);

  const columns = useMemo<DataGridColumn<StockPositionRowResponse>[]>(
    () => [
      { key: "groupName", header: translateMessage(groupMessageKeys[shown?.groupBy ?? "STORE"]), render: (row) => row.groupName },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: StockPositionRowResponse) => row.storeName }] : []),
      { key: "pieceCount", header: translateMessage("reports.column.pieces"), alignment: "end", render: (row) => formatQuantity(row.pieceCount), totalCell: formatQuantity(rowTotals.pieces) },
      { key: "averagePrice", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (row) => formatAverage(averagePriceOf(row.costValueAmount, row.pieceCount)), sortValue: (row) => averagePriceOf(row.costValueAmount, row.pieceCount), totalCell: formatAverage(averagePriceOf(rowTotals.cost, rowTotals.pieces)) },
      { key: "costValueAmount", header: translateMessage("reports.column.costValue"), alignment: "end", render: (row) => money(row.costValueAmount), totalCell: money(rowTotals.cost) },
      { key: "saleValueAmount", header: translateMessage("reports.column.saleValue"), alignment: "end", render: (row) => money(row.saleValueAmount), totalCell: money(rowTotals.sale) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", render: (row) => formatMargin(marginPercentOf(row.saleValueAmount, row.costValueAmount)), sortValue: (row) => marginPercentOf(row.saleValueAmount, row.costValueAmount), totalCell: formatMargin(marginPercentOf(rowTotals.sale, rowTotals.cost)) },
    ],
    [isStoreShown, shown?.groupBy, rowTotals, translateMessage],
  );

  const sizeColumns = useMemo<DataGridColumn<StockSizeRow>[]>(
    () => {
      const productGroup = translateMessage("reports.stockPosition.columnGroup.product");
      const detailGroup = translateMessage("reports.stockPosition.columnGroup.details");
      return [
      { group: productGroup, key: "barcode", header: translateMessage("reports.stockPosition.column.barcode"), render: (line) => <span dir="ltr">{line.barcode}</span> },
      { group: productGroup, key: "productName", isShownWhenGroupCollapsed: true, header: translateMessage("reports.stockPosition.group.product"), render: (line) => line.productName },
      { group: productGroup, key: "sizeCode", isShownWhenGroupCollapsed: true, header: translateMessage("reports.stockPosition.column.size"), render: (line) => <span dir="ltr">{line.sizeCode}</span> },
      { group: productGroup, key: "colorName", isShownWhenGroupCollapsed: true, header: translateMessage("reports.stockPosition.column.color"), render: (line) => line.colorName },
      ...sizeTable.stores.map((store): DataGridColumn<StockSizeRow> => ({
        key: `store-${store.id}`,
        header: store.name,
        group: translateMessage("reports.stockPosition.columnGroup.stores"),
        sortValue: (line) => line.piecesByStore[store.id] ?? 0,
        alignment: "end",
        render: (line) => formatQuantity(line.piecesByStore[store.id] ?? 0),
        totalCell: formatQuantity(sumOf(lineSearch.visibleRows, (line) => line.piecesByStore[store.id] ?? 0)),
      })),
      { group: detailGroup, key: "pieceCount", isShownWhenGroupCollapsed: true, header: translateMessage("reports.stockPosition.column.totalPieces"), alignment: "end", render: (line) => formatQuantity(line.pieceCount), totalCell: formatQuantity(lineTotals.pieces) },
      { group: detailGroup, key: "averagePrice", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (line) => formatAverage(averagePriceOf(line.costValueAmount, line.pieceCount)), sortValue: (line) => averagePriceOf(line.costValueAmount, line.pieceCount), totalCell: formatAverage(averagePriceOf(lineTotals.cost, lineTotals.pieces)) },
      { group: detailGroup, key: "costValueAmount", header: translateMessage("reports.column.costValue"), alignment: "end", render: (line) => money(line.costValueAmount), totalCell: money(lineTotals.cost) },
      { group: detailGroup, key: "saleValueAmount", header: translateMessage("reports.column.saleValue"), alignment: "end", render: (line) => money(line.saleValueAmount), totalCell: money(lineTotals.sale) },
      { group: detailGroup, key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", render: (line) => formatMargin(marginPercentOf(line.saleValueAmount, line.costValueAmount)), sortValue: (line) => marginPercentOf(line.saleValueAmount, line.costValueAmount), totalCell: formatMargin(marginPercentOf(lineTotals.sale, lineTotals.cost)) },
      ...(mayTransfer ? [{ key: "transfer", header: translateMessage("reports.stockPosition.transfer"), isSortable: false, render: (line: StockSizeRow) => <TransferFromStockPosition line={line} stores={sizeTable.stores} /> }] : []),
      ];
    },
    [sizeTable, lineSearch.visibleRows, lineTotals, mayTransfer, translateMessage],
  );

  function handleSubmit() {
    setShown({ storeId, categoryId: filter.categoryId, brandId: filter.brandId, seasonId: filter.seasonId, genderId: filter.genderId, groupBy });
    return true;
  }

  const saleSeries: ChartSeries = { key: "first", name: translateMessage("reports.series.saleValue"), colorVariable: "--viz-1" };
  const costSeries: ChartSeries = { key: "second", name: translateMessage("reports.series.costValue"), colorVariable: "--viz-2" };
  const title = translateMessage("reports.stockPosition.title");

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.stockPosition.subtitle")} />
      <FilterToolbar
        isNothingShownYet={shown === undefined}
        submitLabel={translateMessage("reports.stockPosition.show")}
        onSubmit={handleSubmit}
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.STOCK_VALUE_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.STOCK_VALUE_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="stock-position.csv"
                  loadTable={async () =>
                    isDetail
                      ? {
                          headers: ["Barcode", "Product", "Size", "Colour", ...sizeTable.stores.map((store) => store.name), "Total pieces", "Average price", "Value at cost", "Value at sale price", "Margin %"],
                          rows: sizeTable.lines.map((line) => [line.barcode, line.productName, line.sizeCode, line.colorName, ...sizeTable.stores.map((store) => line.piecesByStore[store.id] ?? 0), line.pieceCount, averagePriceOf(line.costValueAmount, line.pieceCount) ?? "", line.costValueAmount, line.saleValueAmount, marginPercentOf(line.saleValueAmount, line.costValueAmount) ?? ""]),
                        }
                      : {
                          headers: ["Group", "Store", "Pieces", "Average price", "Value at cost", "Value at sale price", "Margin %"],
                          rows: rows.map((row) => [row.groupName, row.storeName, row.pieceCount, averagePriceOf(row.costValueAmount, row.pieceCount) ?? "", row.costValueAmount, row.saleValueAmount, marginPercentOf(row.saleValueAmount, row.costValueAmount) ?? ""]),
                        }
                  }
                />
              )}
            </>
          )
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <ReportStoreSelect name="stock-position-store" storeId={storeId} onStoreIdChange={setStoreId} />
            <FormField label={translateMessage("reports.stockPosition.groupBy")} name="stock-position-group-by">
              {(controlProps) => (
                <NativeSelect {...controlProps} value={groupBy} onChange={(event) => setGroupBy(event.target.value as StockGroupByCode)}>
                  {groupByCodes.map((code) => (
                    <option key={code} value={code}>
                      {translateMessage(groupMessageKeys[code])}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField>
          </div>
          <CatalogueFilterFields fields={["categoryId", "brandId", "seasonId", "genderId"]} values={filter} onChange={setFilter} lookups={lookups} isInDialog />
        </div>
      </FilterToolbar>
      {shown && (
        <>
          <PrintedReportHeading title={title} />
          {report.data?.isTruncated && <InlineNotice tone={ToneNames.warning}>{translateMessage("reports.common.truncated", { count: ROW_LIMIT_SHOWN })}</InlineNotice>}
          {rows.length > 0 && (
            <>
              <StatTiles>
                <StatTile label={translateMessage("reports.tile.pieces")} value={formatQuantity(totals.pieces)} />
                <StatTile label={translateMessage("reports.tile.costValue")} value={money(totals.cost)} />
                <StatTile label={translateMessage("reports.tile.saleValue")} value={money(totals.sale)} />
                <StatTile label={translateMessage("reports.tile.margin")} value={formatMargin(marginPercentOf(totals.sale, totals.cost)) || "-"} />
              </StatTiles>
              {shown.groupBy !== "STORE" && shown.groupBy !== "DETAIL" && (
                <ChartCard title={translateMessage("reports.stockPosition.chart.byGroup")} note={groupPoints.length === CHART_GROUP_COUNT ? translateMessage("reports.common.topNote", { count: CHART_GROUP_COUNT }) : undefined}>
                  <ColumnChart points={groupPoints} series={[saleSeries, costSeries]} title={translateMessage("reports.stockPosition.chart.byGroup")} formatValue={money} />
                </ChartCard>
              )}
              {shown.storeId === "" && storePoints.length > 1 && (
                <ChartCard title={translateMessage("reports.stockPosition.chart.byStore")}>
                  <ColumnChart points={storePoints} series={[saleSeries, costSeries]} title={translateMessage("reports.stockPosition.chart.byStore")} formatValue={money} />
                </ChartCard>
              )}
            </>
          )}
          {isDetail ? (
            <>
              {lineSearch.searchBar}
              <SectionCard isPadded={false}>
                <DataGridTable
                  rows={lineSearch.visibleRows}
                  columns={sizeColumns}
                  getRowKey={(line) => line.key}
                  caption={title}
                  isLoading={report.status === "loading"}
                  errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("reports.common.failed")) : undefined}
                  emptyTitle={translateMessage(lineSearch.isSearching ? "dataGrid.noRowsMatchingSearch" : "reports.common.empty")}
                  showTotalsRow
                  totalsRowLabel={translateMessage("reports.common.totals")}
                />
              </SectionCard>
            </>
          ) : (
            <>
              {rowSearch.searchBar}
              <SectionCard isPadded={false}>
                <DataGridTable
                  rows={rowSearch.visibleRows}
                  columns={columns}
                  getRowKey={(row) => `${row.groupKey}-${row.storeId}`}
                  caption={title}
                  isLoading={report.status === "loading"}
                  errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("reports.common.failed")) : undefined}
                  emptyTitle={translateMessage(rowSearch.isSearching ? "dataGrid.noRowsMatchingSearch" : "reports.common.empty")}
                  showTotalsRow
                  totalsRowLabel={translateMessage("reports.common.totals")}
                />
              </SectionCard>
            </>
          )}
        </>
      )}
    </div>
  );
}
