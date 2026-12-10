"use client";

import { EmptyState } from "@/components/feedback/EmptyState";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { SectionCard } from "@/components/layout/SectionCard";
import { Table, TableBody, TableCell, TableTotals, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useReportSearch } from "@/components/data/useReportSearch";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { describeCommission } from "../logic/commissionFormatting";
import { sumOf } from "@/features/reports/logic/reportFigures";
import type { CommissionDetailReportResponse } from "../types/commissionTypes";
import { CommissionStatusBadge } from "./CommissionStatusBadge";

const money = (amount: number) => formatWholeRupees(amount, { withSymbol: false });

// One row per commission entry (an invoice line and the person it was credited to), with totals over every matching entry. The detail adds up to the summary.
export function CommissionDetailReportTable({ report, isStoreShown }: { report: CommissionDetailReportResponse; isStoreShown: boolean }) {
  const { translateMessage } = useTranslation();
  const search = useReportSearch(report.rows, (entry) => [translateMessage(`commissions.entries.type.${entry.entryTypeCode as "EARN" | "REVERSAL"}`), translateMessage(`commissions.status.${entry.statusCode as "APPROVED" | "PAID"}`)]);
  if (report.rows.length === 0) {
    return <EmptyState title={translateMessage("commissions.report.noRows")} text={translateMessage("commissions.report.noRowsText")} />;
  }
  // While searching, the totals are of the rows found.
  const totals = search.isSearching
    ? { entryCount: search.visibleRows.length, totalBaseAmount: sumOf(search.visibleRows, (entry) => entry.baseAmount), totalCommissionAmount: sumOf(search.visibleRows, (entry) => entry.commissionAmount) }
    : report;
  return (
    <div className="space-y-3">
      {report.isRowLimitReached && <InlineNotice tone={ToneNames.warning}>{translateMessage("commissions.report.truncated")}</InlineNotice>}
      {search.searchBar}
      <SectionCard isPadded={false}>
        <Table aria-label={translateMessage("commissions.report.title")}>
          <TableHeader>
            <TableRow>
              <TableHead>{translateMessage("commissions.entries.column.staff")}</TableHead>
              <TableHead>{translateMessage("commissions.entries.column.date")}</TableHead>
              <TableHead>{translateMessage("commissions.report.column.savedAt")}</TableHead>
              {isStoreShown && <TableHead>{translateMessage("commissions.report.column.store")}</TableHead>}
              <TableHead>{translateMessage("commissions.entries.column.invoice")}</TableHead>
              <TableHead>{translateMessage("commissions.entries.column.type")}</TableHead>
              <TableHead>{translateMessage("commissions.entries.column.rate")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.entries.column.base")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.entries.column.commission")}</TableHead>
              <TableHead>{translateMessage("commissions.entries.column.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableTotals>
            <TableRow>
              <TableCell colSpan={isStoreShown ? 7 : 6}>
                {translateMessage("commissions.report.totals")} ({translateMessage("commissions.report.entryCount", { count: totals.entryCount })})
              </TableCell>
              <TableCell className="text-end" dir="ltr">{money(totals.totalBaseAmount)}</TableCell>
              <TableCell className="text-end" dir="ltr" data-testid="commission-detail-total-commission">{money(totals.totalCommissionAmount)}</TableCell>
              <TableCell />
            </TableRow>
          </TableTotals>
          <TableBody>
            {search.visibleRows.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>{entry.staffName} ({entry.staffCode})</TableCell>
                <TableCell dir="ltr">{entry.saleDate}</TableCell>
                <TableCell dir="ltr">{entry.savedAt}</TableCell>
                {isStoreShown && <TableCell>{entry.storeName}</TableCell>}
                <TableCell>{entry.originalInvoiceNumber ? translateMessage("commissions.entries.returnOf", { number: entry.invoiceNumber, original: entry.originalInvoiceNumber }) : <span dir="ltr">{entry.invoiceNumber}</span>}</TableCell>
                <TableCell>{translateMessage(`commissions.entries.type.${entry.entryTypeCode as "EARN" | "REVERSAL"}`)}</TableCell>
                <TableCell>{describeCommission(translateMessage, entry.calculationTypeCode, entry.rate, entry.fixedAmountPerPiece)}</TableCell>
                <TableCell className="text-end" dir="ltr">{money(entry.baseAmount)}</TableCell>
                <TableCell className="text-end" dir="ltr">{money(entry.commissionAmount)}</TableCell>
                <TableCell>
                  <CommissionStatusBadge statusCode={entry.statusCode} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {search.isSearching && search.visibleRows.length === 0 && <p className="px-5 pb-4 text-sm text-muted-foreground sm:px-6">{translateMessage("dataGrid.noRowsMatchingSearch")}</p>}
      </SectionCard>
    </div>
  );
}
