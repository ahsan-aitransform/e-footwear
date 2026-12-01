"use client";

import { useMemo, useState } from "react";
import { ServerPaginatedDataGrid } from "@/components/data/ServerPaginatedDataGrid";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { PrintButton, PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { CatalogueFilterFields } from "../components/CatalogueFilterFields";
import { ExportCsvButton } from "../components/ExportCsvButton";
import { fetchAllPagesOfList } from "../hooks/fetchAllPagesOfList";
import { useCatalogueLookups } from "../hooks/useCatalogueLookups";
import type { ProductListFilterValues, ProductStockByStoreRowResponse } from "../types/catalogueTypes";

// Products Stock with Sizes on Multiple Stores (docx 4.14): for every product, the stock of each size in every store of the company.
// The search box finds a product by name, code or barcode, and the list can be limited to one price band. Every column sorts (on the server).
// Print and Export follow the person's permissions.
export function ProductStockOnStoresPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const mayPrint = hasPermission(PermissionCodes.PRODUCTS.PRODUCTS_STOCK_WITH_SIZES_ON_MULTIPLE_STORES.PRINT);
  const mayExport = hasPermission(PermissionCodes.PRODUCTS.PRODUCTS_STOCK_WITH_SIZES_ON_MULTIPLE_STORES.EXPORT);
  const lookups = useCatalogueLookups();
  const [filter, setFilter] = useState<ProductListFilterValues>({});
  const stockFilters = { priceBandId: filter.priceBandId };
  const [searchedFilters, setSearchedFilters] = useState(stockFilters);

  const columns = useMemo<DataGridColumn<ProductStockByStoreRowResponse>[]>(
    () => [
      // The keys are the sort fields the server knows.
      { key: "barcode", header: translateMessage("catalogue.field.barcode"), isSortable: true, render: (row) => <span dir="ltr">{row.barcode}</span> },
      { key: "stockQuantity", header: translateMessage("catalogue.field.stock"), isSortable: true, alignment: "end", render: (row) => formatQuantity(row.stockQuantity) },
      { key: "storeName", header: translateMessage("catalogue.filter.store"), isSortable: true, render: (row) => row.storeName },
      { key: "sizeCode", header: translateMessage("catalogue.field.size"), isSortable: true, render: (row) => row.sizeCode },
      { key: "productName", header: translateMessage("catalogue.field.productName"), isSortable: true, render: (row) => row.productName },
    ],
    [translateMessage],
  );

  async function loadExportTable() {
    const result = await fetchAllPagesOfList<ProductStockByStoreRowResponse>(ApiEndpoints.products.stockByStore, searchedFilters);
    if (!result.ok) return { errorMessage: result.problem.message };
    return {
      headers: [translateMessage("catalogue.field.barcode"), translateMessage("catalogue.field.stock"), translateMessage("catalogue.filter.store"), translateMessage("catalogue.field.size"), translateMessage("catalogue.field.productName")],
      rows: result.rows.map((row) => [row.barcode, row.stockQuantity, row.storeName, row.sizeCode, row.productName]),
    };
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={translateMessage("navigation.item.productStockWithSizes")}
        subtitle={translateMessage("catalogue.stockOnStores.subtitle")}
        actions={
          <div className="flex gap-2">
            {mayPrint && <PrintButton />}
            {mayExport && <ExportCsvButton fileName="products-stock-with-sizes.csv" loadTable={loadExportTable} />}
          </div>
        }
      />
      <PrintedReportHeading title={translateMessage("navigation.item.productStockWithSizes")} />
      <SectionCard isPadded={false}>
        <ServerPaginatedDataGrid<ProductStockByStoreRowResponse>
          filterFields={
            <div className="space-y-4">
              <CatalogueFilterFields isInDialog fields={["priceBandId"]} values={filter} onChange={setFilter} lookups={lookups} />
            </div>
          }
          path={ApiEndpoints.products.stockByStore}
          columns={columns}
          getRowKey={(row) => `${row.productId}|${row.storeId}|${row.barcode}`}
          caption={translateMessage("navigation.item.productStockWithSizes")}
          emptyTitle={translateMessage("catalogue.empty.title")}
          emptyText={translateMessage("catalogue.empty.text")}
          filters={stockFilters}
          onSearch={() => setSearchedFilters(stockFilters)}
          searchPlaceholder={translateMessage("catalogue.search.placeholder")}
          offlineCacheName="catalogueStockOnStores"
        />
      </SectionCard>
    </div>
  );
}
