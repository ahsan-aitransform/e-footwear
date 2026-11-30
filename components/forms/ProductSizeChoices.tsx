"use client";

import type { SizeOfProductResponse } from "@/lib/api/hooks/useSizesOfProductCode";
import { useTranslation } from "@/lib/i18n/useTranslation";

// The items under a product code that was typed in a barcode field; choosing one carries on with that item's barcode.
export function ProductSizeChoices({ sizes, onChosen }: Readonly<{ sizes: readonly SizeOfProductResponse[]; onChosen: (barcode: string) => void }>) {
  const { translateMessage } = useTranslation();
  if (sizes.length === 0) return null;
  const title = `${sizes[0].productCode} · ${sizes[0].productName}: ${translateMessage("common.chooseItem")}`;
  return (
    <div className="space-y-2" role="group" aria-label={translateMessage("common.chooseItem")}>
      <p className="text-sm font-medium">{title}</p>
      <ul className="max-h-64 divide-y overflow-auto rounded-lg border" aria-label={title}>
        {sizes.map((size) => (
          <li key={size.variantId}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              onClick={() => onChosen(size.barcode)}
            >
              <span className="font-medium">
                {translateMessage("catalogue.field.size")} {size.sizeCode}
                {size.colorName ? ` · ${size.colorName}` : ""}
              </span>
              <span dir="ltr" className="tabular-nums text-muted-foreground">
                {size.barcode}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
