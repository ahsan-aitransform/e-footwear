"use client";

import { EmptyState } from "@/components/feedback/EmptyState";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { SectionCard } from "@/components/layout/SectionCard";
import { Table, TableBody, TableCell, TableTotals, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useReportSearch } from "@/components/data/useReportSearch";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { sumOf } from "@/features/reports/logic/reportFigures";
import type { CommissionSummaryReportResponse } from "../types/commissionTypes";

const money = (amount: number) => formatWholeRupees(amount, { withSymbol: false });

// One row per staff member and store with what they earned, what returns took back and where the net stands. The totals row, shown first, sums every matching person, not only the rows
// shown, so a report cut at the row limit still has the right totals.
export function CommissionSummaryReportTable({ report, isStoreShown }: { report: CommissionSummaryReportResponse; isStoreShown: boolean }) {
  const { translateMessage } = useTranslation();
  const search = useReportSearch(report.rows);
  if (report.rows.length === 0) {
    return <EmptyState title={translateMessage("commissions.report.noRows")} text={translateMessage("commissions.report.noRowsText")} />;
  }
  // While searching, the totals are of the rows found.
  const totals = search.isSearching
    ? {
        staffCount: new Set(search.visibleRows.map((row) => row.staffId)).size,
        totalBaseAmount: sumOf(search.visibleRows, (row) => row.baseAmount),
        totalEarnedAmount: sumOf(search.visibleRows, (row) => row.earnedAmount),
        totalReversedAmount: sumOf(search.visibleRows, (row) => row.reversedAmount),
        totalNetAmount: sumOf(search.visibleRows, (row) => row.netAmount),
        totalPaidAmount: sumOf(search.visibleRows, (row) => row.paidAmount),
        totalPendingAmount: sumOf(search.visibleRows, (row) => row.pendingAmount),
        totalApprovedAmount: sumOf(search.visibleRows, (row) => row.approvedAmount),
      }
    : report;
  return (
    <div className="space-y-3">
      {report.isRowLimitReached && <InlineNotice tone={ToneNames.warning}>{translateMessage("commissions.report.truncated")}</InlineNotice>}
      {search.searchBar}
      <SectionCard isPadded={false}>
        <Table aria-label={translateMessage("commissions.report.title")}>
          <TableHeader>
            <TableRow>
              <TableHead>{translateMessage("commissions.report.column.code")}</TableHead>
              <TableHead>{translateMessage("commissions.report.column.name")}</TableHead>
              {isStoreShown && <TableHead>{translateMessage("commissions.report.column.store")}</TableHead>}
              <TableHead className="text-end">{translateMessage("commissions.report.column.base")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.report.column.earned")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.report.column.reversed")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.report.column.net")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.report.column.approved")}</TableHead>
              <TableHead className="text-end">{translateMessage("commissions.report.column.paid")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableTotals>
            <TableRow>
              <TableCell colSpan={isStoreShown ? 3 : 2}>
                {translateMessage("commissions.report.totals")} ({translateMessage("commissions.report.staffCount", { count: totals.staffCount })})
              </TableCell>
              <TableCell className="text-end" dir="ltr">{money(totals.totalBaseAmount)}</TableCell>
              <TableCell className="text-end" dir="ltr">{money(totals.totalEarnedAmount)}</TableCell>
              <TableCell className="text-end" dir="ltr">{money(totals.totalReversedAmount)}</TableCell>
              <TableCell className="text-end" dir="ltr" data-testid="commission-report-total-net">{money(totals.totalNetAmount)}</TableCell>
              <TableCell className="text-end" dir="ltr">{money(totals.totalPendingAmount + totals.totalApprovedAmount)}</TableCell>
              <TableCell className="text-end" dir="ltr" data-testid="commission-report-total-paid">{money(totals.totalPaidAmount)}</TableCell>
            </TableRow>
          </TableTotals>
          <TableBody>
            {search.visibleRows.map((row) => (
              <TableRow key={`${row.staffId}-${row.storeId}`}>
                <TableCell dir="ltr">{row.staffCode}</TableCell>
                <TableCell>{row.staffName}</TableCell>
                {isStoreShown && <TableCell>{row.storeName}</TableCell>}
                <TableCell className="text-end" dir="ltr">{money(row.baseAmount)}</TableCell>
                <TableCell className="text-end" dir="ltr">{money(row.earnedAmount)}</TableCell>
                <TableCell className="text-end" dir="ltr">{money(row.reversedAmount)}</TableCell>
                <TableCell className="text-end font-medium" dir="ltr">{money(row.netAmount)}</TableCell>
                <TableCell className="text-end" dir="ltr">{money(row.pendingAmount + row.approvedAmount)}</TableCell>
                <TableCell className="text-end" dir="ltr">{money(row.paidAmount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {search.isSearching && search.visibleRows.length === 0 && <p className="px-5 pb-4 text-sm text-muted-foreground sm:px-6">{translateMessage("dataGrid.noRowsMatchingSearch")}</p>}
      </SectionCard>
    </div>
  );
}
