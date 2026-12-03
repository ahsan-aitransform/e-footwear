"use client";

import { useMemo } from "react";
import { FormField } from "@/components/forms/FormField";
import { SearchableSelect, type SearchableSelectOption } from "@/components/forms/SearchableSelect";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { VendorLookupItemResponse } from "@/features/purchases/types/purchaseReturnTypes";

// The vendor of a product: one dropdown with every active vendor, filtered by typing a name or code. The product's own vendor stays in the list even when
// it has been made inactive since.
export function ProductVendorSelect({
  vendorId,
  vendorName,
  onVendorChange,
  errorMessage,
}: {
  vendorId: string;
  vendorName: string;
  onVendorChange: (vendorId: string, vendorName: string) => void;
  errorMessage?: string;
}) {
  const { translateMessage } = useTranslation();
  const lookup = useApiQuery<VendorLookupItemResponse[]>(ApiEndpoints.vendors.lookup);
  const options = useMemo<SearchableSelectOption<string>[]>(() => {
    const found = (lookup.data ?? []).map((vendor) => ({ value: vendor.id, label: vendor.name, keywords: vendor.code }));
    return vendorId !== "" && !found.some((option) => option.value === vendorId) ? [{ value: vendorId, label: vendorName, keywords: "" }, ...found] : found;
  }, [lookup.data, vendorId, vendorName]);

  return (
    <FormField label={translateMessage("catalogue.field.vendor")} name="vendorId" isRequired errorMessage={errorMessage}>
      {(controlProps) => (
        <SearchableSelect
          {...controlProps}
          options={options}
          value={vendorId === "" ? null : vendorId}
          onValueChange={(next) => onVendorChange(next ?? "", options.find((option) => option.value === next)?.label ?? "")}
        />
      )}
    </FormField>
  );
}
