"use client";

import { FormField } from "@/components/forms/FormField";
import { SearchableMultiSelect } from "@/components/forms/SearchableMultiSelect";
import { SearchableSelect } from "@/components/forms/SearchableSelect";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useIsSingleStoreUser } from "@/lib/session/useIsSingleStoreUser";
import type { CatalogueLookups } from "../hooks/useCatalogueLookups";
import type { ProductListFilterValues } from "../types/catalogueTypes";

export type CatalogueFilterFieldName = "storeId" | "departmentId" | "categoryId" | "brandId" | "genderId" | "seasonId" | "colorId" | "priceBandId";

const lookupByField = {
  storeId: "storeOptions",
  departmentId: "departmentOptions",
  categoryId: "categoryOptions",
  brandId: "brandOptions",
  genderId: "genderOptions",
  seasonId: "seasonOptions",
  colorId: "colorOptions",
  priceBandId: "priceBandOptions",
} as const satisfies Record<CatalogueFilterFieldName, keyof CatalogueLookups>;

const labelByField = {
  storeId: "catalogue.filter.store",
  departmentId: "catalogue.filter.department",
  categoryId: "catalogue.filter.category",
  brandId: "catalogue.filter.brand",
  genderId: "catalogue.filter.gender",
  seasonId: "catalogue.filter.season",
  colorId: "catalogue.filter.color",
  priceBandId: "catalogue.filter.priceBand",
} as const;

// The dropdown filters of the product screens. Each is searchable and can be cleared ("all"). Choosing another department
// clears the category, because categories belong to one department.
export function CatalogueFilterFields({
  fields,
  values,
  onChange,
  lookups,
  multipleSelections = {},
  isInDialog = false,
}: {
  fields: readonly CatalogueFilterFieldName[];
  values: ProductListFilterValues;
  onChange: (values: ProductListFilterValues) => void;
  lookups: CatalogueLookups;
  // A field listed here takes several choices, kept by the screen instead of in `values`.
  multipleSelections?: Partial<Record<CatalogueFilterFieldName, { values: readonly string[]; onValuesChange: (values: string[]) => void }>>;
  // A dialog has room for two fields beside each other, whatever the width of the screen.
  isInDialog?: boolean;
}) {
  const { translateMessage } = useTranslation();
  const isSingleStoreUser = useIsSingleStoreUser();
  const shownFields = isSingleStoreUser ? fields.filter((field) => field !== "storeId") : fields;
  return (
    <div className={isInDialog ? "grid gap-4 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"}>
      {shownFields.map((field) => (
        <FormField key={field} label={translateMessage(labelByField[field])} name={`catalogue-filter-${field}`}>
          {(controlProps) => {
            const multiple = multipleSelections[field];
            return multiple ? (
              <SearchableMultiSelect
                {...controlProps}
                options={lookups[lookupByField[field]]}
                values={multiple.values}
                placeholder={translateMessage("catalogue.filter.all")}
                onValuesChange={multiple.onValuesChange}
              />
            ) : (
              <SearchableSelect
                {...controlProps}
                options={lookups[lookupByField[field]]}
                value={values[field] ?? null}
                isClearable
                placeholder={translateMessage("catalogue.filter.all")}
                onValueChange={(next) => onChange({ ...values, [field]: next ?? undefined, ...(field === "departmentId" ? { categoryId: undefined } : {}) })}
              />
            );
          }}
        </FormField>
      ))}
    </div>
  );
}
