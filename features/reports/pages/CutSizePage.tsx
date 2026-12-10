"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { FilterToolbar } from "@/components/data/FilterToolbar";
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
import { ChartCard, ColumnChart, StatTile, StatTiles, type ChartSeries } from "../components/ReportCharts";
import { averagePriceOf, formatMargin, marginPercentOf, missingPerSize, sumOf } from "../logic/reportFigures";
import type { CutSizeResponse, CutSizeRowResponse } from "../types/businessReportTypes";

type Shown = { storeId: string; categoryId?: string; brandId?: string; seasonId?: string; genderId?: string; minimumMissingSizes: string };

const minimumChoices = ["1", "2", "3", "4"];
const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;

const formatAverage = (amount: number | null) => (amount === null ? "" : formatWholeRupees(amount));

function totalsOf(list: readonly CutSizeRowResponse[]) {
  return ({ pieces: sumOf(list, (row) => row.pieceCount), missing: sumOf(list, (row) => row.missingSizeCount), cost: sumOf(list, (row) => row.costValueAmount), sale: sumOf(list, (row) => row.saleValueAmount) });
}

// Cut Size: the articles (product and colour) a store still holds whose size run is broken: some sizes in stock, others gone. The chart shows which sizes are
// missing most often, which is what to reorder or transfer in first.
export function CutSizePage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const lookups = useCatalogueLookups();
  const [storeId, setStoreId] = useState("");
  const [filter, setFilter] = useState<ProductListFilterValues>({});
  const [minimumMissingSizes, setMinimumMissingSizes] = useState("1");
  const [shown, setShown] = useState<Shown>();
  const report = useApiQuery<CutSizeResponse>(ApiEndpoints.businessReports.cutSize, {
    query: shown ? { ...shown, storeId: shown.storeId || undefined } : {},
    enabled: shown !== undefined,
  });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = shown?.storeId === "";

  const totals = useMemo(() => totalsOf(rows), [rows]);
  const search = useReportSearch(rows);
  const tableTotals = useMemo(() => totalsOf(search.visibleRows), [search.visibleRows]);
  const sizePoints = useMemo(() => missingPerSize(rows), [rows]);

  const columns = useMemo<DataGridColumn<CutSizeRowResponse>[]>(
    () => [
      { key: "productName", header: translateMessage("reports.column.product"), render: (row) => row.productName },
      { key: "productCode", header: translateMessage("reports.column.code"), isSecondary: true, render: (row) => <span dir="ltr">{row.productCode}</span> },
      { key: "colorName", header: translateMessage("reports.cutSize.column.color"), render: (row) => row.colorName ?? "-" },
      ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: CutSizeRowResponse) => row.storeName }] : []),
      { key: "availableSizes", header: translateMessage("reports.cutSize.column.available"), render: (row) => <span dir="ltr">{row.availableSizes}</span> },
      { key: "missingSizes", header: translateMessage("reports.cutSize.column.missing"), render: (row) => <span dir="ltr">{row.missingSizes}</span> },
      { key: "missingSizeCount", header: translateMessage("reports.cutSize.column.missingCount"), alignment: "end", render: (row) => translateMessage("reports.cutSize.column.missingOf", { missing: row.missingSizeCount, total: row.totalSizeCount }), sortValue: (row) => row.missingSizeCount, totalCell: tableTotals.missing },
      { key: "pieceCount", header: translateMessage("reports.column.pieces"), alignment: "end", render: (row) => formatQuantity(row.pieceCount), totalCell: formatQuantity(tableTotals.pieces) },
      { key: "averagePrice", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (row) => formatAverage(averagePriceOf(row.costValueAmount, row.pieceCount)), sortValue: (row) => averagePriceOf(row.costValueAmount, row.pieceCount), totalCell: formatAverage(averagePriceOf(tableTotals.cost, tableTotals.pieces)) },
      { key: "costValueAmount", header: translateMessage("reports.column.costValue"), alignment: "end", isSecondary: true, render: (row) => money(row.costValueAmount), totalCell: money(tableTotals.cost) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", render: (row) => formatMargin(marginPercentOf(row.saleValueAmount, row.costValueAmount)), sortValue: (row) => marginPercentOf(row.saleValueAmount, row.costValueAmount), totalCell: formatMargin(marginPercentOf(tableTotals.sale, tableTotals.cost)) },
    ],
    [isStoreShown, tableTotals, translateMessage],
  );

  function handleSubmit() {
    setShown({ storeId, categoryId: filter.categoryId, brandId: filter.brandId, seasonId: filter.seasonId, genderId: filter.genderId, minimumMissingSizes });
    return true;
  }

  const title = translateMessage("reports.cutSize.title");
  const chartTitle = translateMessage("reports.cutSize.chart.bySize");
  const series: ChartSeries = { key: "first", name: translateMessage("reports.cutSize.series.articles"), colorVariable: "--viz-1" };

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.cutSize.subtitle")} />
      <FilterToolbar
        isNothingShownYet={shown === undefined}
        submitLabel={translateMessage("reports.cutSize.show")}
        onSubmit={handleSubmit}
        actions={
          report.data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.CUT_SIZE_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.CUT_SIZE_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="cut-size.csv"
                  loadTable={async () => ({
                    headers: ["Product", "Code", "Colour", "Store", "Sizes in stock", "Missing sizes", "Missing count", "Sizes in run", "Pieces", "Average price", "Value at cost", "Margin %"],
                    rows: rows.map((row) => [row.productName, row.productCode, row.colorName, row.storeName, row.availableSizes, row.missingSizes, row.missingSizeCount, row.totalSizeCount, row.pieceCount, averagePriceOf(row.costValueAmount, row.pieceCount) ?? "", row.costValueAmount, marginPercentOf(row.saleValueAmount, row.costValueAmount) ?? ""]),
                  })}
                />
              )}
            </>
          )
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <ReportStoreSelect name="cut-size-store" storeId={storeId} onStoreIdChange={setStoreId} />
            <FormField label={translateMessage("reports.cutSize.minimumMissing")} name="cut-size-minimum-missing">
              {(controlProps) => (
                <NativeSelect {...controlProps} value={minimumMissingSizes} onChange={(event) => setMinimumMissingSizes(event.target.value)}>
                  {minimumChoices.map((choice) => (
                    <option key={choice} value={choice}>
                      {choice}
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
                <StatTile label={translateMessage("reports.cutSize.tile.articles")} value={String(rows.length)} />
                <StatTile label={translateMessage("reports.cutSize.tile.missing")} value={String(totals.missing)} />
                <StatTile label={translateMessage("reports.tile.pieces")} value={formatQuantity(totals.pieces)} />
                <StatTile label={translateMessage("reports.tile.costValue")} value={money(totals.cost)} />
              </StatTiles>
              <ChartCard title={chartTitle}>
                <ColumnChart points={sizePoints} series={[series]} title={chartTitle} formatValue={formatQuantity} />
              </ChartCard>
            </>
          )}
          {search.searchBar}
          <SectionCard isPadded={false}>
            <DataGridTable
              rows={search.visibleRows}
              columns={columns}
              getRowKey={(row) => `${row.productId}-${row.colorName}-${row.storeId}`}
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
