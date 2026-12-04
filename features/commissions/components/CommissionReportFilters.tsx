"use client";

import { FilterToolbar } from "@/components/data/FilterToolbar";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useState } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { DateTimeField, isValidDateTime } from "@/components/forms/DateTimeField";
import { FormField } from "@/components/forms/FormField";
import { OptionSelect, type OptionSelectOption } from "@/components/forms/OptionSelect";
import { endOfTodayAsDateTime, splitDateTime, startOfCurrentMonthAsDateTime } from "@/features/accounting/logic/reportDates";
import { StoreFilterSelect } from "@/features/payroll/components/StoreFilterSelect";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { CommissionStaffFilterSelect } from "./CommissionStaffFilterSelect";
import { ProductFilterFields, productFilterQuery, type ProductFilters } from "@/features/catalogue/components/ProductFilterFields";

export const CommissionReportForms = { summary: "summary", detail: "detail" } as const;
export type CommissionReportForm = (typeof CommissionReportForms)[keyof typeof CommissionReportForms];

export type SubmittedCommissionReportFilters = {
  storeId: string;
  staffId: string;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  form: CommissionReportForm;
} & ProductFilters;

// The filters of the Commission Report (docx 8.14: store, then its salesmen, from, to, and Summary or Detail). From and To are the date and time the entries
// were saved. The report is asked for only when the person presses Show report, so a half-typed date never sends a request.
export function CommissionReportFilters({ onSubmit }: { onSubmit: (filters: SubmittedCommissionReportFilters) => void }) {
  const { translateMessage } = useTranslation();
  const [storeId, setStoreId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [from, setFrom] = useState(startOfCurrentMonthAsDateTime);
  const [to, setTo] = useState(endOfTodayAsDateTime);
  const [form, setForm] = useState<CommissionReportForm>(CommissionReportForms.summary);
  const [productFilters, setProductFilters] = useState<ProductFilters>({});
  const [message, setMessage] = useErrorMessage();

  const formOptions: OptionSelectOption[] = [
    { value: CommissionReportForms.summary, label: translateMessage("commissions.report.form.summary") },
    { value: CommissionReportForms.detail, label: translateMessage("commissions.report.form.detail") },
  ];

  // The people offered depend on the store, so the choice does not survive a change of store.
  function chooseStore(chosenStoreId: string) {
    setStoreId(chosenStoreId);
    setStaffId("");
  }

  function handleSubmit() {
    if (!isValidDateTime(from) || !isValidDateTime(to)) {
      setMessage(translateMessage("commissions.report.error.dates"));
      return false;
    }
    if (from > to) {
      setMessage(translateMessage("commissions.report.error.dateOrder"));
      return false;
    }
    setMessage(undefined);
    const first = splitDateTime(from);
    const last = splitDateTime(to);
    onSubmit({ storeId, staffId, fromDate: first.date, fromTime: first.time, toDate: last.date, toTime: last.time, form, ...productFilterQuery(productFilters) });
  }

  return (
    <>
      <FilterToolbar submitLabel={translateMessage("commissions.report.show")} onSubmit={handleSubmit}>
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <StoreFilterSelect name="commission-report-store" label={translateMessage("commissions.report.store")} allStoresLabel={translateMessage("commissions.report.allStores")} storeId={storeId} onStoreIdChange={chooseStore} />
          <CommissionStaffFilterSelect storeId={storeId} name="commission-report-staff" label={translateMessage("commissions.report.staff")} allStaffLabel={translateMessage("commissions.report.allStaff")} staffId={staffId} onStaffIdChange={setStaffId} />
          <DateTimeField label={translateMessage("commissions.report.fromDate")} name="commission-report-from" isRequired value={from} onValueChange={setFrom} />
          <DateTimeField label={translateMessage("commissions.report.toDate")} name="commission-report-to" isRequired value={to} onValueChange={setTo} />
          <FormField label={translateMessage("commissions.report.form")} name="commission-report-form">
            {(controlProps) => <OptionSelect {...controlProps} options={formOptions} value={form} onValueChange={(next) => setForm(next === CommissionReportForms.detail ? CommissionReportForms.detail : CommissionReportForms.summary)} />}
          </FormField>
        </div>
        <div className="mt-4">
          <ProductFilterFields values={productFilters} onChange={setProductFilters} />
        </div>
      </FilterToolbar>
      <FormResultNotice errorMessage={message} />
    </>
  );
}
