"use client";

import { FilterToolbar } from "@/components/data/FilterToolbar";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useState, type ReactNode } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { DateTimeField, isValidDateTime } from "@/components/forms/DateTimeField";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { ReportStoreSelect } from "@/features/accounting/components/ReportStoreSelect";
import { endOfTodayAsDateTime, isIsoDateRangeOrdered, splitDateTime, startOfCurrentMonthAsDateTime } from "@/features/accounting/logic/reportDates";
import { ProductFilterFields, productFilterQuery, type ProductFilters } from "@/features/catalogue/components/ProductFilterFields";

export type InventoryReportFilters = { storeId: string; fromDate: string; fromTime: string; toDate: string; toTime: string } & ProductFilters;

// The filters every inventory report shares (docx 8.20 to 8.31): Store first, then From and To (date and time the records were saved), category, brand, season
// and gender, and the Show button, in the filter dialog; a report adds its own fields. The moments are checked here. The toolbar never prints.
export function InventoryReportFilterBar({
  onShow,
  extraFields,
  actions,
  onStoreChange,
}: {
  onShow: (filters: InventoryReportFilters) => void;
  extraFields?: ReactNode;
  actions?: ReactNode;
  // for a screen whose own fields depend on the chosen store
  onStoreChange?: (storeId: string) => void;
}) {
  const { translateMessage } = useTranslation();
  const [filters, setFilters] = useState({ storeId: "", from: startOfCurrentMonthAsDateTime(), to: endOfTodayAsDateTime() });
  const [productFilters, setProductFilters] = useState<ProductFilters>({});
  const [errorMessage, setErrorMessage] = useErrorMessage();

  function handleSubmit() {
    setErrorMessage(undefined);
    if (!isValidDateTime(filters.from) || !isValidDateTime(filters.to)) {
      setErrorMessage(translateMessage("fields.invalidDate"));
      return false;
    }
    if (!isIsoDateRangeOrdered(filters.from, filters.to)) {
      setErrorMessage(translateMessage("inventory.report.dateOrder"));
      return false;
    }
    const from = splitDateTime(filters.from);
    const to = splitDateTime(filters.to);
    onShow({ storeId: filters.storeId, fromDate: from.date, fromTime: from.time, toDate: to.date, toTime: to.time, ...productFilterQuery(productFilters) });
    return true;
  }

  return (
    <>
      <FilterToolbar submitLabel={translateMessage("inventory.report.show")} onSubmit={handleSubmit} actions={actions}>
        <div className="grid gap-4 sm:grid-cols-2">
          <ReportStoreSelect name="inventoryReportStore" storeId={filters.storeId} onStoreIdChange={(storeId) => { setFilters((current) => ({ ...current, storeId })); onStoreChange?.(storeId); }} />
          <DateTimeField label={translateMessage("inventory.common.fromDate")} name="inventoryReportFrom" value={filters.from} onValueChange={(from) => setFilters((current) => ({ ...current, from }))} />
          <DateTimeField label={translateMessage("inventory.common.toDate")} name="inventoryReportTo" value={filters.to} onValueChange={(to) => setFilters((current) => ({ ...current, to }))} />
          {extraFields}
        </div>
        <div className="mt-4">
          <ProductFilterFields values={productFilters} onChange={setProductFilters} />
        </div>
      </FilterToolbar>
      <FormResultNotice errorMessage={errorMessage} />
    </>
  );
}
