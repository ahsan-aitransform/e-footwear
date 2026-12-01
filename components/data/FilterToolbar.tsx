"use client";

import { useTranslation } from "@/lib/i18n/useTranslation";
import { FilterDialog, type FilterDialogProps } from "./FilterDialog";

// The row above a report or a table without a search box: the "Filters" button at its end.
export function FilterToolbar({ isNothingShownYet = false, actions, ...dialog }: Readonly<FilterDialogProps & { isNothingShownYet?: boolean; actions?: React.ReactNode }>) {
  const { translateMessage } = useTranslation();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
      {isNothingShownYet && <p className="me-auto text-sm text-muted-foreground">{translateMessage("filters.hint")}</p>}
      {actions}
      <FilterDialog {...dialog} />
    </div>
  );
}
