"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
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
import { ExportCsvButton } from "@/features/catalogue/components/ExportCsvButton";
import { InventoryReportFilterBar, type InventoryReportFilters } from "@/features/inventory/components/InventoryReportFilterBar";
import { ChartCard, RankedBars, StatTile, StatTiles, type ChartSeries } from "../components/ReportCharts";
import { averagePriceOf, formatMargin, marginPercentOf, sumOf, type ChartPoint } from "../logic/reportFigures";
import type { DeadStockResponse, DeadStockRowResponse } from "../types/businessReportTypes";

const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;
const TOP_ROW_COUNT = 10;
const DEFAULT_MINIMUM_QUANTITY = "1";

type Shown = { filters: InventoryReportFilters; minimumQuantitySold: number };

// A whole number of 1 or more; anything else is not a minimum.
function parseMinimumQuantity(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text);
  return value >= 1 ? value : null;
}

function formatDay(day: string, languageCode: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat(languageCode, { day: "numeric", month: "short", year: "numeric" }).format(new Date(year, month - 1, date));
}

const formatAverage = (amount: number | null) => (amount === null ? "" : formatWholeRupees(amount));

function totalsOf(list: readonly DeadStockRowResponse[]) {
  return ({ pieces: sumOf(list, (row) => row.piecesInStock), sold: sumOf(list, (row) => row.piecesSold), cost: sumOf(list, (row) => row.costValueAmount), sale: sumOf(list, (row) => row.saleValueAmount) });
}

// Dead Stock: the products still in stock that sold fewer pieces than the minimum in the time chosen (1 = did not sell at all), with the day each last sold
// and the money tied up in them at cost. Products that never sold come first, then the ones that sold longest ago.
export function DeadStockPage() {
  const { translateMessage, languageCode } = useTranslation();
  const { hasPermission } = usePermissions();
  const [minimumText, setMinimumText] = useState(DEFAULT_MINIMUM_QUANTITY);
  const [shown, setShown] = useState<Shown>();
  const minimumQuantity = parseMinimumQuantity(minimumText);
  const report = useApiQuery<DeadStockResponse>(ApiEndpoints.businessReports.deadStock, {
    query: shown ? { ...shown.filters, storeId: shown.filters.storeId || undefined, minimumQuantitySold: shown.minimumQuantitySold } : {},
    enabled: shown !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = shown?.filters.storeId === "";

  const totals = useMemo(() => totalsOf(rows), [rows]);
  const search = useReportSearch(rows);
  const tableTotals = useMemo(() => totalsOf(search.visibleRows), [search.visibleRows]);
  const topPoints = useMemo<ChartPoint[]>(
    () =>
      [...rows]
        .sort((first, second) => second.costValueAmount - first.costValueAmount)
        .slice(0, TOP_ROW_COUNT)
        .map((row) => ({ key: `${row.productId}-${row.storeId}`, label: isStoreShown ? `${row.productName} (${row.storeName})` : row.productName, first: row.costValueAmount })),
    [rows, isStoreShown],
  );

  const lastSoldText = (row: DeadStockRowResponse) => (row.lastSoldOn ? formatDay(row.lastSoldOn, languageCode) : translateMessage("reports.deadStock.neverSold"));
  const columns = useMemo<DataGridColumn<DeadStockRowResponse>[]>(
    () => [
      { key: "productName", header: translateMessage("reports.column.product"), render: (row) => row.productName },
      { key: "productCode", header: translateMessage("reports.column.code"), isSecondary: true, render: (row) => <span dir="ltr">{row.productCode}</span> },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: DeadStockRowResponse) => row.storeName }] : []),
      { key: "piecesInStock", header: translateMessage("reports.column.inStock"), alignment: "end", render: (row) => formatQuantity(row.piecesInStock), totalCell: formatQuantity(tableTotals.pieces) },
      { key: "piecesSold", header: translateMessage("reports.column.sold"), alignment: "end", render: (row) => formatQuantity(row.piecesSold), totalCell: formatQuantity(tableTotals.sold) },
      {
        key: "lastSoldOn",
        header: translateMessage("reports.column.lastSold"),
        render: (row) => lastSoldText(row),
        sortValue: (row) => row.lastSoldOn ?? "",
      },
      { key: "averagePrice", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (row) => formatAverage(averagePriceOf(row.costValueAmount, row.piecesInStock)), sortValue: (row) => averagePriceOf(row.costValueAmount, row.piecesInStock), totalCell: formatAverage(averagePriceOf(tableTotals.cost, tableTotals.pieces)) },
      { key: "costValueAmount", header: translateMessage("reports.column.costValue"), alignment: "end", render: (row) => money(row.costValueAmount), totalCell: money(tableTotals.cost) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", render: (row) => formatMargin(marginPercentOf(row.saleValueAmount, row.costValueAmount)), sortValue: (row) => marginPercentOf(row.saleValueAmount, row.costValueAmount), totalCell: formatMargin(marginPercentOf(tableTotals.sale, tableTotals.cost)) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isStoreShown, tableTotals, translateMessage, languageCode],
  );

  const costSeries: ChartSeries = { key: "first", name: translateMessage("reports.column.costValue"), colorVariable: "--viz-1" };
  const title = translateMessage("reports.deadStock.title");

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.deadStock.subtitle")} />
      <InventoryReportFilterBar
        onShow={(filters) => {
          if (minimumQuantity !== null) setShown({ filters, minimumQuantitySold: minimumQuantity });
        }}
        extraFields={
          <TextInputField
            label={translateMessage("reports.deadStock.minimumQuantity")}
            name="dead-stock-minimum-quantity"
            hint={translateMessage("reports.deadStock.minimumQuantityHint")}
            errorMessage={minimumQuantity === null ? translateMessage("reports.deadStock.invalidMinimum") : undefined}
            inputMode="numeric"
            value={minimumText}
            onChange={(event) => setMinimumText(event.target.value)}
          />
        }
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.DEAD_STOCK_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.DEAD_STOCK_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="dead-stock.csv"
                  loadTable={async () => ({
                    headers: ["Product", "Code", "Store", "In stock", "Sold", "Last sold", "Average price", "Value at cost", "Margin %"],
                    rows: rows.map((row) => [row.productName, row.productCode, row.storeName, row.piecesInStock, row.piecesSold, row.lastSoldOn ?? "", averagePriceOf(row.costValueAmount, row.piecesInStock) ?? "", row.costValueAmount, marginPercentOf(row.saleValueAmount, row.costValueAmount) ?? ""]),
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
                <StatTile label={translateMessage("reports.tile.deadProducts")} value={formatQuantity(rows.length)} />
                <StatTile label={translateMessage("reports.tile.pieces")} value={formatQuantity(totals.pieces)} />
                <StatTile label={translateMessage("reports.tile.costValue")} value={money(totals.cost)} />
              </StatTiles>
              <ChartCard title={translateMessage("reports.deadStock.chart.byValue")}>
                <RankedBars points={topPoints} series={costSeries} title={translateMessage("reports.deadStock.chart.byValue")} formatValue={money} />
              </ChartCard>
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
