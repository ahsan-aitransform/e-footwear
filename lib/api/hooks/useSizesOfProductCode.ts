"use client";

import { useState } from "react";
import { apiRequest } from "@/lib/api/apiRequest";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";

export type SizeOfProductResponse = { variantId: string; productCode: string; productName: string; barcode: string; sizeCode: string; colorName: string | null };

// A barcode names one size; a product code names a product with all its sizes. A barcode field asks this before it looks anything up, so a
// typed product code is never a failed lookup: its items are listed to choose from.
export function useSizesOfProductCode() {
  const [sizes, setSizes] = useState<SizeOfProductResponse[]>([]);

  // The barcode to carry on with, or null when the text is a product code with several items, which are then listed. A product code with one
  // item carries on with that item's barcode; anything else comes back as typed.
  async function resolveBarcode(typedText: string): Promise<string | null> {
    setSizes([]);
    const result = await apiRequest<SizeOfProductResponse[]>(ApiEndpoints.products.sizesByCode, { query: { code: typedText } });
    const found = result.ok && Array.isArray(result.data) ? result.data : [];
    if (found.length > 1) {
      setSizes(found);
      return null;
    }
    return found[0]?.barcode ?? typedText;
  }

  return { sizes, resolveBarcode, clearSizes: () => setSizes([]) };
}
