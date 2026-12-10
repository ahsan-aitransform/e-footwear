"use client";

import { useMemo, useState } from "react";
import { ServerPaginatedDataGrid } from "@/components/data/ServerPaginatedDataGrid";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { PageHeader } from "@/components/layout/PageHeader";
import { PrintButton, PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { formatMargin, marginPercentOf } from "@/features/reports/logic/reportFigures";
import { CatalogueFilterFields } from "../components/CatalogueFilterFields";
import { ExportCsvButton } from "../components/ExportCsvButton";
import { fetchAllPagesOfList } from "../hooks/fetchAllPagesOfList";
import { useCatalogueLookups } from "../hooks/useCatalogueLookups";
import type { ProductListFilterValues, ProductReportRowResponse } from "../types/catalogueTypes";

// Product Report (docx 4.15): one line per product and store with its prices, brand, season, colour and stock, filtered by category,
// brand, season, gender, colour and price band. A product whose sizes have different prices shows the highest purchase and sale price (recorded in the status file).
export function ProductReportPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const lookups = useCatalogueLookups();
  const [filter, setFilter] = useState<ProductListFilterValues>({});
  const mayPrint = hasPermission(PermissionCodes.PRODUCTS.PRODUCT_REPORT.PRINT);
  const mayExport = hasPermission(PermissionCodes.PRODUCTS.PRODUCT_REPORT.EXPORT);
  const reportFilters = { categoryId: filter.categoryId, genderId: filter.genderId, brandId: filter.brandId, seasonId: filter.seasonId, colorId: filter.colorId, priceBandId: filter.priceBandId };
  const [searchedFilters, setSearchedFilters] = useState(reportFilters);

  const columns = useMemo<DataGridColumn<ProductReportRowResponse>[]>(
    () => [
      { key: "productCode", header: translateMessage("catalogue.field.productCode"), render: (row) => <span dir="ltr">{row.productCode}</span> },
      { key: "productName", header: translateMessage("catalogue.field.productName"), render: (row) => row.productName },
      { key: "purchasePrice", header: translateMessage("catalogue.field.purchasePrice"), alignment: "end", render: (row) => formatWholeRupees(row.purchasePrice, { withSymbol: false }) },
      { key: "averageCost", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (row) => (row.averageCost == null ? "" : formatWholeRupees(row.averageCost, { withSymbol: false })) },
      { key: "salePrice", header: translateMessage("catalogue.field.salePrice"), alignment: "end", render: (row) => formatWholeRupees(row.salePrice, { withSymbol: false }) },
      { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", render: (row) => formatMargin(marginPercentOf(row.salePrice, row.purchasePrice)), sortValue: (row) => marginPercentOf(row.salePrice, row.purchasePrice) },
      { key: "vendorName", header: translateMessage("catalogue.field.vendor"), render: (row) => row.vendorName },
      { key: "brandName", header: translateMessage("catalogue.field.brand"), isSecondary: true, render: (row) => row.brandName ?? "" },
      { key: "seasonName", header: translateMessage("catalogue.field.season"), isSecondary: true, render: (row) => row.seasonName ?? "" },
      { key: "colorName", header: translateMessage("catalogue.field.color"), isSecondary: true, render: (row) => row.colorName ?? "" },
      { key: "priceBandName", header: translateMessage("catalogue.field.priceBand"), isSecondary: true, render: (row) => row.priceBandName ?? "" },
      { key: "storeName", header: translateMessage("catalogue.filter.store"), render: (row) => row.storeName },
      { key: "stockQuantity", header: translateMessage("catalogue.field.stock"), alignment: "end", render: (row) => formatQuantity(row.stockQuantity) },
    ],
    [translateMessage],
  );

  async function loadExportTable() {
    const result = await fetchAllPagesOfList<ProductReportRowResponse>(ApiEndpoints.products.report, searchedFilters);
    if (!result.ok) return { errorMessage: result.problem.message };
    return {
      headers: [translateMessage("catalogue.field.productCode"), translateMessage("catalogue.field.productName"), translateMessage("catalogue.field.purchasePrice"), translateMessage("reports.column.averagePrice"), translateMessage("catalogue.field.salePrice"), translateMessage("reports.column.margin"), translateMessage("catalogue.field.vendor"), translateMessage("catalogue.field.brand"), translateMessage("catalogue.field.season"), translateMessage("catalogue.field.color"), translateMessage("catalogue.field.priceBand"), translateMessage("catalogue.filter.store"), translateMessage("catalogue.field.stock")],
      rows: result.rows.map((row) => [row.productCode, row.productName, row.purchasePrice, row.averageCost ?? "", row.salePrice, marginPercentOf(row.salePrice, row.purchasePrice) ?? "", row.vendorName, row.brandName, row.seasonName, row.colorName, row.priceBandName ?? "", row.storeName, row.stockQuantity]),
    };
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={translateMessage("navigation.item.productReport")}
        subtitle={translateMessage("catalogue.report.subtitle")}
        actions={
          <div className="flex gap-2">
            {mayPrint && <PrintButton />}
            {mayExport && <ExportCsvButton fileName="product-report.csv" loadTable={loadExportTable} />}
          </div>
        }
      />
      <PrintedReportHeading title={translateMessage("navigation.item.productReport")} />
        <ServerPaginatedDataGrid<ProductReportRowResponse>
          filterFields={
            <div className="space-y-4">
              <CatalogueFilterFields isInDialog fields={["categoryId", "brandId", "seasonId", "genderId", "colorId", "priceBandId"]} values={filter} onChange={setFilter} lookups={lookups} />
            </div>
          }
          path={ApiEndpoints.products.report}
          columns={columns}
          getRowKey={(row) => `${row.productId}|${row.storeId}`}
          caption={translateMessage("navigation.item.productReport")}
          emptyTitle={translateMessage("catalogue.empty.title")}
          emptyText={translateMessage("catalogue.empty.text")}
          filters={reportFilters}
          onSearch={() => setSearchedFilters(reportFilters)}
          searchPlaceholder={translateMessage("catalogue.search.placeholder")}
          offlineCacheName="catalogueProductReport"
          isSearchDetached
        />
    </div>
  );
}
