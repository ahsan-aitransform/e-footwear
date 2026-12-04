"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { TextInputField } from "@/components/forms/TextInputField";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { useReportSearch } from "@/components/data/useReportSearch";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { PrintButton, PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { ExportCsvButton } from "@/features/catalogue/components/ExportCsvButton";
import { TransferCharts } from "@/features/reports/components/ReportChartSections";
import { sumOf } from "@/features/reports/logic/reportFigures";
import { InventoryReportFilterBar, type InventoryReportFilters } from "../components/InventoryReportFilterBar";
import { InventoryStatusBadge } from "../components/InventoryStatusBadge";
import { presentStatusCode } from "../logic/inventoryStatusPresentation";
import { TransferReportScopeCodes, type StockTransferReportResponse } from "../types/inventoryTypes";
import { productFilterQuery } from "@/features/catalogue/components/ProductFilterFields";

type Row = StockTransferReportResponse["rows"][number];

// Stock Transfer Report (docx 8.21): the lines of the transfers saved in a period, for all stores or one store (sent or received), or for one transfer ID. One row per size:
// the pieces sent, received and missing, and their value. Cancelled drafts are not listed.
export function StockTransferReportPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const [transferCode, setTransferCode] = useState("");
  const [submitted, setSubmitted] = useState<{ filters: InventoryReportFilters; transferCode: string }>();
  // A transfer number asks for that transfer; without one, the chosen store (or every store).
  const scopeCode = submitted?.transferCode ? TransferReportScopeCodes.byTransfer : submitted?.filters.storeId ? TransferReportScopeCodes.byStore : TransferReportScopeCodes.all;
  const report = useApiQuery<StockTransferReportResponse>(ApiEndpoints.inventory.reports.stockTransfers, {
    query: submitted
      ? {
          scopeCode,
          transferCode: submitted.transferCode || undefined,
          storeId: scopeCode === TransferReportScopeCodes.byStore ? submitted.filters.storeId : undefined,
          fromDate: submitted.filters.fromDate,
          fromTime: submitted.filters.fromTime,
          toDate: submitted.filters.toDate,
          toTime: submitted.filters.toTime,
          ...productFilterQuery(submitted.filters),
        }
      : {},
    enabled: submitted !== undefined,
  });
  const data = report.data;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const search = useReportSearch(rows, (row) => [translateMessage(presentStatusCode(row.statusCode).messageKey)]);

  const columns = useMemo<DataGridColumn<Row>[]>(
    () => [
      { key: "number", header: translateMessage("inventory.transfer.column.number"), render: (row) => <span dir="ltr">{row.transferCode}</span> },
      { key: "savedAt", header: translateMessage("inventory.column.savedAt"), render: (row) => <span dir="ltr">{row.savedAt}</span> },
      { key: "from", header: translateMessage("inventory.transfer.column.fromStore"), render: (row) => row.fromStoreName },
      { key: "to", header: translateMessage("inventory.transfer.column.toStore"), render: (row) => row.toStoreName },
      { key: "status", header: translateMessage("inventory.detail.status"), isSecondary: true, render: (row) => <InventoryStatusBadge statusCode={row.statusCode} /> },
      { key: "barcode", header: translateMessage("inventory.column.barcode"), render: (row) => <span dir="ltr">{row.barcode}</span> },
      { key: "product", header: translateMessage("inventory.column.product"), render: (row) => `${row.productName} (${row.sizeCode})` },
      { key: "shipped", header: translateMessage("inventory.transfer.column.shipped"), alignment: "end", render: (row) => formatQuantity(row.quantityShipped), totalCell: data ? formatQuantity(search.isSearching ? sumOf(search.visibleRows, (row) => row.quantityShipped) : data.totalQuantityShipped) : "" },
      { key: "received", header: translateMessage("inventory.transfer.column.received"), alignment: "end", render: (row) => formatQuantity(row.quantityReceived), totalCell: data ? formatQuantity(search.isSearching ? sumOf(search.visibleRows, (row) => row.quantityReceived) : data.totalQuantityReceived) : "" },
      { key: "missing", header: translateMessage("inventory.transfer.column.missing"), alignment: "end", render: (row) => formatQuantity(row.quantityMissing), totalCell: data ? formatQuantity(search.isSearching ? sumOf(search.visibleRows, (row) => row.quantityMissing) : data.totalQuantityMissing) : "" },
      { key: "value", header: translateMessage("inventory.column.total"), alignment: "end", render: (row) => formatWholeRupees(row.valueAmount), totalCell: data ? formatWholeRupees(search.isSearching ? sumOf(search.visibleRows, (row) => row.valueAmount) : data.totalValueAmount) : "" },
    ],
    [data, search.isSearching, search.visibleRows, translateMessage],
  );

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("inventory.report.transfer.title")} subtitle={translateMessage("inventory.report.transfer.subtitle")} />
      <InventoryReportFilterBar
        onShow={(filters) => setSubmitted({ filters, transferCode: transferCode.trim() })}
        extraFields={
          <TextInputField label={translateMessage("inventory.report.transfer.number")} name="transferReportCode" dir="ltr" placeholder="ST-MAIN-LHR-001" value={transferCode} onChange={(event) => setTransferCode(event.target.value)} />
        }
        actions={
          data && (
            <>
              {hasPermission(PermissionCodes.REPORTS.STOCK_TRANSFER_REPORT.PRINT) && <PrintButton />}
              {hasPermission(PermissionCodes.REPORTS.STOCK_TRANSFER_REPORT.EXPORT) && (
                <ExportCsvButton
                  fileName="stock-transfer-report.csv"
                  loadTable={async () => ({
                    headers: ["Transfer ID", "Saved on", "From", "To", "Barcode", "Product", "Size", "Sent", "Received", "Missing", "Value"],
                    rows: data.rows.map((row) => [row.transferCode, row.savedAt, row.fromStoreName, row.toStoreName, row.barcode, row.productName, row.sizeCode, row.quantityShipped, row.quantityReceived, row.quantityMissing, row.valueAmount]),
                  })}
                />
              )}
            </>
          )
        }
      />
      {data && <TransferCharts rows={data.rows} />}
      {submitted && (
        <>
          {search.searchBar}
          <SectionCard isPadded={false}>
            <PrintedReportHeading title={translateMessage("inventory.report.transfer.title")} />
            <DataGridTable
              rows={search.visibleRows}
              columns={columns}
              getRowKey={(row) => `${row.transferId}-${row.barcode}`}
              caption={translateMessage("inventory.report.transfer.title")}
              isLoading={report.status === "loading"}
              errorMessage={report.status === "error" ? (report.problem?.message ?? translateMessage("inventory.report.failed")) : undefined}
              emptyTitle={translateMessage(search.isSearching ? "dataGrid.noRowsMatchingSearch" : "inventory.report.empty")}
              showTotalsRow
              totalsRowLabel={translateMessage("inventory.column.totals")}
            />
          </SectionCard>
        </>
      )}
    </div>
  );
}
