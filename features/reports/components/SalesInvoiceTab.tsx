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
import { formatMargin, marginPercentOf, profitOf, sumOf } from "../logic/reportFigures";
import type { SalesInvoiceReportResponse, SalesInvoiceReportRowResponse, SalesReportQuery } from "../types/businessReportTypes";
import { StatTile, StatTiles } from "./ReportCharts";
import { SalesReportActions } from "./SalesReportActions";

const money = (amount: number) => formatWholeRupees(amount);
const ROW_LIMIT_SHOWN = 5000;
const dateAndTime = (value: string) => value.slice(0, 16).replace("T", " ");

// The Invoice tab: one row for each posted bill, newest first; a return shows with negative pieces and amounts. With filters, a bill counts only its matching lines.
export function SalesInvoiceTab({ query }: { query: SalesReportQuery }) {
  const { translateMessage } = useTranslation();
  const report = useApiQuery<SalesInvoiceReportResponse>(ApiEndpoints.businessReports.salesInvoices, { query });
  const rows = useMemo(() => report.data?.rows ?? [], [report.data]);
  const isStoreShown = !query.storeId;
  const totals = useMemo(() => {
    const net = sumOf(rows, (row) => row.netSalesAmount);
    const cost = sumOf(rows, (row) => row.costAmount);
    return { net, cost, profit: profitOf(net, cost), margin: marginPercentOf(net, cost), quantity: sumOf(rows, (row) => row.quantity), discount: sumOf(rows, (row) => row.discountAmount) };
  }, [rows]);
  const typeName = (docType: string) => translateMessage(docType === "RETURN" ? "reports.sales.docType.return" : "reports.sales.docType.sale");

  const columns: DataGridColumn<SalesInvoiceReportRowResponse>[] = [
    { key: "invoiceNo", header: translateMessage("reports.column.billNo"), render: (row) => <span dir="ltr">{row.invoiceNo}</span> },
    { key: "occurredAt", header: translateMessage("reports.column.date"), render: (row) => <span dir="ltr">{dateAndTime(row.occurredAt)}</span>, sortValue: (row) => row.occurredAt },
    { key: "docType", header: translateMessage("reports.column.type"), isSecondary: true, render: (row) => typeName(row.docType) },
    ...(isStoreShown ? [{ key: "storeName", header: translateMessage("reports.common.store"), render: (row: SalesInvoiceReportRowResponse) => row.storeName }] : []),
    { key: "salesmanName", header: translateMessage("reports.sales.tab.salesman"), render: (row) => row.salesmanName ?? "-" },
    { key: "quantity", header: translateMessage("reports.column.netQuantity"), alignment: "end", render: (row) => formatQuantity(row.quantity), totalCell: formatQuantity(totals.quantity) },
    { key: "discountAmount", header: translateMessage("reports.column.discount"), alignment: "end", isSecondary: true, render: (row) => money(row.discountAmount), totalCell: money(totals.discount) },
    { key: "netSalesAmount", header: translateMessage("reports.column.netSales"), alignment: "end", render: (row) => money(row.netSalesAmount), totalCell: money(totals.net) },
    { key: "costAmount", header: translateMessage("reports.column.cost"), alignment: "end", isSecondary: true, render: (row) => money(row.costAmount), totalCell: money(totals.cost) },
    { key: "profit", header: translateMessage("reports.column.profit"), alignment: "end", render: (row) => money(profitOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => profitOf(row.netSalesAmount, row.costAmount), totalCell: money(totals.profit) },
    { key: "margin", header: translateMessage("reports.column.margin"), alignment: "end", isSecondary: true, render: (row) => formatMargin(marginPercentOf(row.netSalesAmount, row.costAmount)), sortValue: (row) => marginPercentOf(row.netSalesAmount, row.costAmount), totalCell: formatMargin(totals.margin) },
  ];

  return (
    <>
      {report.data && (
        <SalesReportActions
          fileName="sales-by-invoice.csv"
          table={() => ({
            headers: ["Bill no", "Date", "Type", "Store", "Salesman", "Net pieces", "Discount", "Net sales", "Cost", "Profit", "Margin %"],
            rows: rows.map((row) => [row.invoiceNo, dateAndTime(row.occurredAt), row.docType, row.storeName, row.salesmanName, row.quantity, row.discountAmount, row.netSalesAmount, row.costAmount, profitOf(row.netSalesAmount, row.costAmount), marginPercentOf(row.netSalesAmount, row.costAmount) ?? ""]),
          })}
        />
      )}
      {report.data?.isTruncated && <InlineNotice tone={ToneNames.warning}>{translateMessage("reports.common.truncated", { count: ROW_LIMIT_SHOWN })}</InlineNotice>}
      {rows.length > 0 && (
        <StatTiles>
          <StatTile label={translateMessage("reports.tile.netSales")} value={money(totals.net)} />
          <StatTile label={translateMessage("reports.tile.profit")} value={money(totals.profit)} />
          <StatTile label={translateMessage("reports.tile.margin")} value={formatMargin(totals.margin) || "-"} />
          <StatTile label={translateMessage("reports.tile.piecesSold")} value={formatQuantity(totals.quantity)} />
        </StatTiles>
      )}
      <SectionCard isPadded={false}>
        <DataGridTable
          rows={rows}
          columns={columns}
          getRowKey={(row) => row.invoiceId}
          caption={translateMessage("reports.sales.tab.invoice")}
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
