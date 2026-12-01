"use client";

import { FilterToolbar } from "@/components/data/FilterToolbar";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useState } from "react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { FormResultNotice, InlineNotice } from "@/components/feedback/InlineNotice";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { DateTimeField, isValidDateTime } from "@/components/forms/DateTimeField";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { requireAnyPermission } from "@/lib/permissions/permissionChecks";
import { PrintButton, PrintedReportHeading } from "../components/PrintControls";
import { ReportStoreSelect } from "../components/ReportStoreSelect";
import { formatColumnAmount } from "../logic/balanceFormatting";
import { endOfTodayAsDateTime, splitDateTime } from "../logic/reportDates";
import type { TrialBalanceResponse } from "../types/accountReportTypes";

type TrialBalanceFilters = { asOfDate: string; asOfTime: string; storeId: string; includeZeroBalances: boolean };

// Trial Balance (docx 8.3): the totals of every account head as on a date. Total debit must equal total credit because every journal entry balances;
// if they ever differ the screen says so loudly instead of hiding it.
export function TrialBalancePage() {
  const { translateMessage } = useTranslation();
  const [asOf, setAsOf] = useState(endOfTodayAsDateTime);
  const [storeId, setStoreId] = useState("");
  const [includeZeroBalances, setIncludeZeroBalances] = useState(false);
  const [submitted, setSubmitted] = useState<TrialBalanceFilters | null>(null);
  const [message, setMessage] = useErrorMessage();

  const report = useApiQuery<TrialBalanceResponse>(ApiEndpoints.accountReports.trialBalance, { query: submitted ?? {}, enabled: submitted !== null });

  function handleSubmit() {
    setMessage(undefined);
    if (!isValidDateTime(asOf)) {
      setMessage(translateMessage("fields.invalidDate"));
      return false;
    }
    setSubmitted({ asOfDate: splitDateTime(asOf).date, asOfTime: splitDateTime(asOf).time, storeId, includeZeroBalances });
  }

  const isStoreShown = submitted?.storeId === "";
  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("accounting.reports.trial.title")} subtitle={translateMessage("accounting.reports.trial.subtitle")} />
      <FilterToolbar isNothingShownYet={submitted === null} submitLabel={translateMessage("accounting.common.showReport")} onSubmit={handleSubmit}>
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <ReportStoreSelect name="trial-store" storeId={storeId} onStoreIdChange={setStoreId} />
          <DateTimeField label={translateMessage("accounting.reports.trial.asOf")} name="trial-as-of" value={asOf} onValueChange={setAsOf} isRequired />
          <div className="flex items-center gap-2 pb-1">
            <Checkbox id="trial-include-zero" checked={includeZeroBalances} onCheckedChange={(checked) => setIncludeZeroBalances(checked === true)} />
            <Label htmlFor="trial-include-zero">{translateMessage("accounting.reports.trial.includeZero")}</Label>
          </div>
        </div>
      </FilterToolbar>
      <FormResultNotice errorMessage={message} />

      {submitted !== null && report.status === "loading" && <LoadingIndicator />}
      {submitted !== null && report.status === "error" && <FormResultNotice errorMessage={report.problem?.message} />}
      {report.data && (
        <div className="space-y-4">
          <div className="flex justify-end print:hidden">
            <PermissionGate requirement={requireAnyPermission(PermissionCodes.REPORTS.TRIAL_BALANCE.PRINT)}>
              <PrintButton />
            </PermissionGate>
          </div>
          <PrintedReportHeading title={translateMessage("accounting.reports.trial.printTitle", { date: `${report.data.asOfDate} ${submitted?.asOfTime ?? ""}` })} />
          <InlineNotice tone={report.data.isBalanced ? ToneNames.success : ToneNames.warning}>
            {translateMessage(report.data.isBalanced ? "accounting.reports.trial.balanced" : "accounting.reports.trial.notBalanced")}
          </InlineNotice>
          {report.data.rows.length === 0 ? (
            <EmptyState title={translateMessage("accounting.common.noRows")} text={translateMessage("accounting.common.noRowsText")} />
          ) : (
            <SectionCard isPadded={false}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{translateMessage("accounting.reports.trial.column.head")}</TableHead>
                    {isStoreShown && <TableHead>{translateMessage("accounting.reports.column.store")}</TableHead>}
                    <TableHead className="text-end">{translateMessage("accounting.reports.trial.column.totalDebit")}</TableHead>
                    <TableHead className="text-end">{translateMessage("accounting.reports.trial.column.totalCredit")}</TableHead>
                    <TableHead className="text-end">{translateMessage("accounting.reports.trial.column.balanceDebit")}</TableHead>
                    <TableHead className="text-end">{translateMessage("accounting.reports.trial.column.balanceCredit")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.data.rows.map((row) => (
                    <TableRow key={`${row.groupCode}-${row.storeId}`}>
                      <TableCell>
                        <span dir="ltr">{row.groupCode}</span> {row.groupTitle}
                      </TableCell>
                      {isStoreShown && <TableCell>{row.storeName}</TableCell>}
                      <TableCell className="text-end">{formatColumnAmount(row.totalDebitAmount)}</TableCell>
                      <TableCell className="text-end">{formatColumnAmount(row.totalCreditAmount)}</TableCell>
                      <TableCell className="text-end">{formatColumnAmount(row.balanceDebitAmount)}</TableCell>
                      <TableCell className="text-end">{formatColumnAmount(row.balanceCreditAmount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={isStoreShown ? 2 : 1}>{translateMessage("accounting.common.totals")}</TableCell>
                    <TableCell className="text-end" data-testid="trial-total-debit">{formatColumnAmount(report.data.totalDebitAmount)}</TableCell>
                    <TableCell className="text-end" data-testid="trial-total-credit">{formatColumnAmount(report.data.totalCreditAmount)}</TableCell>
                    <TableCell className="text-end">{formatColumnAmount(report.data.totalBalanceDebitAmount)}</TableCell>
                    <TableCell className="text-end">{formatColumnAmount(report.data.totalBalanceCreditAmount)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </SectionCard>
          )}
        </div>
      )}
    </div>
  );
}
