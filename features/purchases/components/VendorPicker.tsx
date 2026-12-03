"use client";

import { useMemo, useState } from "react";
import { FormField } from "@/components/forms/FormField";
import { SearchableSelect, type SearchableSelectOption } from "@/components/forms/SearchableSelect";
import { Input } from "@/components/ui/input";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { useSuggestionSearch } from "@/lib/api/hooks/useSuggestionSearch";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { SUGGESTION_MINIMUM_LENGTH } from "@/lib/constants/paginationDefaults";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { VendorLookupItemResponse } from "../types/purchaseReturnTypes";

// A vendor chosen from a search that asks the server once a few characters are typed (a company can have thousands of vendors). The chosen vendor stays in
// the list even when a newer search no longer returns it.
export function VendorPicker({
  name,
  label,
  vendor,
  onVendorChange,
  errorMessage,
  isRequired = false,
}: {
  name: string;
  label: string;
  vendor: VendorLookupItemResponse | null;
  onVendorChange: (vendor: VendorLookupItemResponse | null) => void;
  errorMessage?: string;
  isRequired?: boolean;
}) {
  const { translateMessage } = useTranslation();
  const [searchText, setSearchText] = useState("");
  const search = useSuggestionSearch(searchText);
  const lookup = useApiQuery<VendorLookupItemResponse[]>(ApiEndpoints.vendors.lookup, { query: { searchText: search.searchText }, enabled: search.isReady });
  const found = useMemo(() => (search.isReady ? (lookup.data ?? []) : []), [search.isReady, lookup.data]);
  const merged = useMemo(() => (vendor !== null && !found.some((candidate) => candidate.id === vendor.id) ? [vendor, ...found] : found), [found, vendor]);
  const options = useMemo<SearchableSelectOption<string>[]>(() => merged.map((candidate) => ({ value: candidate.id, label: `${candidate.code} ${candidate.name}`.trim() })), [merged]);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label={translateMessage("purchaseReturn.vendorSearch")} name={`${name}-search`} hint={search.isTooShort ? translateMessage("common.typeMoreToSearch", { count: SUGGESTION_MINIMUM_LENGTH }) : undefined}>
        {(controlProps) => <Input {...controlProps} type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} />}
      </FormField>
      <FormField label={label} name={name} isRequired={isRequired} errorMessage={errorMessage}>
        {(controlProps) => (
          <SearchableSelect
            {...controlProps}
            options={options}
            value={vendor?.id ?? null}
            onValueChange={(id) => onVendorChange(id === null ? null : (merged.find((candidate) => candidate.id === id) ?? null))}
            placeholder={search.isReady && lookup.status === "success" && options.length === 0 ? translateMessage("purchaseReturn.vendorNothing") : translateMessage("purchaseReturn.vendorChoose")}
            isClearable
          />
        )}
      </FormField>
    </div>
  );
}
