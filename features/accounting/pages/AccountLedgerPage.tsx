"use client";

import { FilterToolbar } from "@/components/data/FilterToolbar";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { DateTimeField, isValidDateTime } from "@/components/forms/DateTimeField";
import { FormField } from "@/components/forms/FormField";
import { SearchableSelect, type SearchableSelectOption } from "@/components/forms/SearchableSelect";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { useCursorPages } from "@/lib/api/hooks/useCursorPages";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { QueryStringParameterNames } from "@/lib/constants/paginationDefaults";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { requireAnyPermission } from "@/lib/permissions/permissionChecks";
import { PrintButton, PrintedReportHeading } from "../components/PrintControls";
import { ReportStoreSelect } from "../components/ReportStoreSelect";
import { formatAmountWithSide, formatColumnAmount } from "../logic/balanceFormatting";
import { endOfTodayAsDateTime, isIsoDateRangeOrdered, splitDateTime, startOfCurrentMonthAsDateTime } from "../logic/reportDates";
import type { AccountLedgerResponse, AccountLookupItemResponse } from "../types/accountReportTypes";

const LEDGER_PAGE_SIZE = 100;

type LedgerFilters = {
  accountId: string;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  storeId: string;
  includeDescriptions: boolean;
};

// Account Ledger (docx 8.1): every debit and credit of one account, saved between two moments, with a running balance. The store is chosen first; the
// Account box then lists the accounts of that store only, and typing part of a name or number narrows it. "No description" prints without narrations. The opening balance, the totals and the closing balance
// come from the server and cover the whole range, not only the page on screen.
export function AccountLedgerPage() {
  const { translateMessage } = useTranslation();
  const [chosenAccountId, setChosenAccountId] = useState<string | null>(null);
  const [from, setFrom] = useState(startOfCurrentMonthAsDateTime);
  const [to, setTo] = useState(endOfTodayAsDateTime);
  const [storeId, setStoreId] = useState("");
  const [includeDescriptions, setIncludeDescriptions] = useState(true);
  const [submitted, setSubmitted] = useState<LedgerFilters | null>(null);
  const pages = useCursorPages(JSON.stringify(submitted));
  const [message, setMessage] = useErrorMessage();

  const accounts = useApiQuery<AccountLookupItemResponse[]>(ApiEndpoints.accountReports.accounts, { query: { storeId } });
  const accountOptions = useMemo<SearchableSelectOption<string>[]>(
    () => (accounts.data ?? []).map((account) => ({ value: account.accountId, label: account.title, description: `${account.groupTitle} · ${account.storeName}`, keywords: account.code })),
    [accounts.data],
  );
  // The accounts offered depend on the store, so the choice does not survive a change of store.
  function chooseStore(chosenStoreId: string) {
    setStoreId(chosenStoreId);
    setChosenAccountId(null);
  }

  const ledger = useApiQuery<AccountLedgerResponse>(ApiEndpoints.accountReports.ledger, {
    query: submitted
      ? {
          accountId: submitted.accountId,
          fromDate: submitted.fromDate,
          fromTime: submitted.fromTime,
          toDate: submitted.toDate,
          toTime: submitted.toTime,
          storeId: submitted.storeId,
          includeDescriptions: submitted.includeDescriptions,
          [QueryStringParameterNames.cursor]: pages.cursor,
          [QueryStringParameterNames.pageSize]: LEDGER_PAGE_SIZE,
        }
      : {},
    enabled: submitted !== null,
  });

  function handleSubmit() {
    setMessage(undefined);
    if (!isValidDateTime(from) || !isValidDateTime(to)) {
      setMessage(translateMessage("fields.invalidDate"));
      return false;
    }
    if (!isIsoDateRangeOrdered(from, to)) {
      setMessage(translateMessage("accounting.reports.error.dateOrder"));
      return false;
    }
    if (!chosenAccountId) {
      setMessage(translateMessage("accounting.reports.error.chooseAccount"));
      return false;
    }
    pages.goToFirstPage();
    setSubmitted({
      accountId: chosenAccountId,
      fromDate: splitDateTime(from).date,
      fromTime: splitDateTime(from).time,
      toDate: splitDateTime(to).date,
      toTime: splitDateTime(to).time,
      storeId,
      includeDescriptions,
    });
  }

  const isStoreShown = submitted?.storeId === "";
  // The columns before the amounts.
  const textColumnCount = isStoreShown ? 5 : 4;
  const words = { debit: translateMessage("accounting.common.dr"), credit: translateMessage("accounting.common.cr") };
  const totalPages = ledger.data ? Math.max(1, Math.ceil(ledger.data.lines.totalCount / LEDGER_PAGE_SIZE)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("accounting.reports.ledger.title")} subtitle={translateMessage("accounting.reports.ledger.subtitle")} />
      <FilterToolbar isNothingShownYet={submitted === null} submitLabel={translateMessage("accounting.common.showReport")} onSubmit={handleSubmit}>
        <div className="space-y-4">
          <ReportStoreSelect name="ledger-store" storeId={storeId} onStoreIdChange={chooseStore} />
          <FormField label={translateMessage("accounting.reports.ledger.account")} name="ledger-account" isRequired>
            {(controlProps) => (
              <SearchableSelect
                {...controlProps}
                options={accountOptions}
                value={chosenAccountId}
                onValueChange={setChosenAccountId}
                placeholder={translateMessage("accounting.reports.ledger.accountPlaceholder")}
                emptyMessage={accounts.status === "loading" ? translateMessage("common.loading") : undefined}
                isClearable
              />
            )}
          </FormField>
          <div className="grid items-end gap-4 sm:grid-cols-2">
            <DateTimeField label={translateMessage("accounting.common.from")} name="ledger-from" value={from} onValueChange={setFrom} isRequired />
            <DateTimeField label={translateMessage("accounting.common.to")} name="ledger-to" value={to} onValueChange={setTo} isRequired />
            <div className="flex items-center gap-2 pb-1">
              <Checkbox id="ledger-no-description" checked={!includeDescriptions} onCheckedChange={(checked) => setIncludeDescriptions(checked !== true)} />
              <Label htmlFor="ledger-no-description">{translateMessage("accounting.reports.ledger.noDescription")}</Label>
            </div>
          </div>
        </div>
      </FilterToolbar>
      <FormResultNotice errorMessage={message} />

      {submitted !== null && ledger.status === "loading" && <LoadingIndicator />}
      {submitted !== null && ledger.status === "error" && <FormResultNotice errorMessage={ledger.problem?.message} />}
      {ledger.data && (
        <div className="space-y-4">
          <div className="flex justify-end print:hidden">
            <PermissionGate requirement={requireAnyPermission(PermissionCodes.REPORTS.ACCOUNT_LEDGER.PRINT)}>
              <PrintButton />
            </PermissionGate>
          </div>
          <PrintedReportHeading
            title={translateMessage("accounting.reports.ledger.printTitle", {
              account: `${ledger.data.account.code} ${ledger.data.account.title}`,
              from: `${submitted?.fromDate} ${submitted?.fromTime}`,
              to: `${submitted?.toDate} ${submitted?.toTime}`,
            })}
          />
          {ledger.data.lines.items.length === 0 && ledger.data.openingBalanceAmount === 0 ? (
            <EmptyState title={translateMessage("accounting.common.noRows")} text={translateMessage("accounting.common.noRowsText")} />
          ) : (
            <SectionCard isPadded={false}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{translateMessage("accounting.reports.ledger.column.date")}</TableHead>
                    <TableHead>{translateMessage("accounting.reports.column.savedAt")}</TableHead>
                    {isStoreShown && <TableHead>{translateMessage("accounting.reports.column.store")}</TableHead>}
                    <TableHead>{translateMessage("accounting.reports.ledger.column.type")}</TableHead>
                    <TableHead>{translateMessage("accounting.reports.ledger.column.description")}</TableHead>
                    <TableHead className="text-end">{translateMessage("accounting.reports.ledger.column.debit")}</TableHead>
                    <TableHead className="text-end">{translateMessage("accounting.reports.ledger.column.credit")}</TableHead>
                    <TableHead className="text-end">{translateMessage("accounting.reports.ledger.column.balance")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell colSpan={textColumnCount + 2}>{translateMessage("accounting.reports.ledger.openingBalance")}</TableCell>
                    <TableCell className="text-end" data-testid="ledger-opening-balance">{formatAmountWithSide(ledger.data.openingBalanceAmount, ledger.data.openingBalanceSideCode, words)}</TableCell>
                  </TableRow>
                  {ledger.data.lines.items.map((line, index) => (
                    <TableRow key={`${line.entryId}-${index}`}>
                      <TableCell dir="ltr">{line.entryDate}</TableCell>
                      <TableCell dir="ltr">{line.savedAt}</TableCell>
                      {isStoreShown && <TableCell>{line.storeName}</TableCell>}
                      <TableCell>{line.sourceTypeCode}</TableCell>
                      <TableCell>{line.description ?? ""}</TableCell>
                      <TableCell className="text-end">{formatColumnAmount(line.debitAmount)}</TableCell>
                      <TableCell className="text-end">{formatColumnAmount(line.creditAmount)}</TableCell>
                      <TableCell className="text-end">{formatAmountWithSide(line.runningBalanceAmount, line.runningBalanceSideCode, words)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={textColumnCount}>{translateMessage("accounting.common.totals")}</TableCell>
                    <TableCell className="text-end" data-testid="ledger-total-debit">{formatColumnAmount(ledger.data.totalDebitAmount)}</TableCell>
                    <TableCell className="text-end" data-testid="ledger-total-credit">{formatColumnAmount(ledger.data.totalCreditAmount)}</TableCell>
                    <TableCell />
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={textColumnCount + 2}>{translateMessage("accounting.reports.ledger.closingBalance")}</TableCell>
                    <TableCell className="text-end" data-testid="ledger-closing-balance">{formatAmountWithSide(ledger.data.closingBalanceAmount, ledger.data.closingBalanceSideCode, words)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 p-3 print:hidden">
                  <Button type="button" variant="outline" size="sm" disabled={pages.pageNumber <= 1} onClick={pages.goToPreviousPage}>
                    {translateMessage("accounting.common.previousPage")}
                  </Button>
                  <span className="text-sm">{translateMessage("accounting.common.pageOf", { page: pages.pageNumber, total: Math.max(pages.pageNumber, totalPages) })}</span>
                  <Button type="button" variant="outline" size="sm" disabled={!ledger.data.lines.nextCursor} onClick={() => { const next = ledger.data?.lines.nextCursor; if (next) pages.goToNextPage(next); }}>
                    {translateMessage("accounting.common.nextPage")}
                  </Button>
                </div>
              )}
            </SectionCard>
          )}
        </div>
      )}
    </div>
  );
}
