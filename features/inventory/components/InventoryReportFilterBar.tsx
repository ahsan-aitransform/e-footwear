"use client";

import { FilterToolbar } from "@/components/data/FilterToolbar";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useState, type ReactNode } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { DateField, isValidIsoDate } from "@/components/forms/DateField";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { ReportStoreSelect } from "@/features/accounting/components/ReportStoreSelect";
import { firstDayOfCurrentMonthAsIsoDate, isIsoDateRangeOrdered, todayAsIsoDate } from "@/features/accounting/logic/reportDates";

export type InventoryReportFilters = { storeId: string; fromDate: string; toDate: string };

// The filters every inventory report shares (docx 8.20 to 8.31): Store, From, To and the Show button, in the filter dialog; a report adds its own fields. The
// dates are checked here. The toolbar never prints.
export function InventoryReportFilterBar({
  onShow,
  extraFields,
  isStoreEnabled = true,
  actions,
}: {
  onShow: (filters: InventoryReportFilters) => void;
  extraFields?: ReactNode;
  isStoreEnabled?: boolean;
  actions?: ReactNode;
}) {
  const { translateMessage } = useTranslation();
  const [filters, setFilters] = useState<InventoryReportFilters>({ storeId: "", fromDate: firstDayOfCurrentMonthAsIsoDate(), toDate: todayAsIsoDate() });
  const [errorMessage, setErrorMessage] = useErrorMessage();

  function handleSubmit() {
    setErrorMessage(undefined);
    if (!isValidIsoDate(filters.fromDate) || !isValidIsoDate(filters.toDate)) {
      setErrorMessage(translateMessage("fields.invalidDate"));
      return false;
    }
    if (!isIsoDateRangeOrdered(filters.fromDate, filters.toDate)) {
      setErrorMessage(translateMessage("inventory.report.dateOrder"));
      return false;
    }
    onShow(filters);
    return true;
  }

  return (
    <>
      <FilterToolbar submitLabel={translateMessage("inventory.report.show")} onSubmit={handleSubmit} actions={actions}>
        <div className="grid gap-4 sm:grid-cols-2">
          {isStoreEnabled && <ReportStoreSelect name="inventoryReportStore" storeId={filters.storeId} onStoreIdChange={(storeId) => setFilters((current) => ({ ...current, storeId }))} />}
          <DateField label={translateMessage("inventory.common.fromDate")} name="inventoryReportFrom" value={filters.fromDate} onValueChange={(fromDate) => setFilters((current) => ({ ...current, fromDate }))} />
          <DateField label={translateMessage("inventory.common.toDate")} name="inventoryReportTo" value={filters.toDate} onValueChange={(toDate) => setFilters((current) => ({ ...current, toDate }))} />
          {extraFields}
        </div>
      </FilterToolbar>
      <FormResultNotice errorMessage={errorMessage} />
    </>
  );
}
