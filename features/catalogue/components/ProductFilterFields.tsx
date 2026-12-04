"use client";

import { useCatalogueLookups } from "../hooks/useCatalogueLookups";
import type { ProductListFilterValues } from "../types/catalogueTypes";
import { CatalogueFilterFields } from "./CatalogueFilterFields";

export type ProductFilters = Pick<ProductListFilterValues, "categoryId" | "brandId" | "seasonId" | "genderId">;

// The four filters as query parameters; one not chosen is left out of the request.
export function productFilterQuery({ categoryId, brandId, seasonId, genderId }: ProductFilters): ProductFilters {
  return { categoryId: categoryId || undefined, brandId: brandId || undefined, seasonId: seasonId || undefined, genderId: genderId || undefined };
}

// Category, brand, season and gender, as every product report offers them in its filter dialog.
export function ProductFilterFields({ values, onChange }: { values: ProductFilters; onChange: (values: ProductFilters) => void }) {
  const lookups = useCatalogueLookups();
  return <CatalogueFilterFields fields={["categoryId", "brandId", "seasonId", "genderId"]} values={values} onChange={onChange} lookups={lookups} isInDialog />;
}
