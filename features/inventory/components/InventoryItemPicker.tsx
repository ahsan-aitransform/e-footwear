"use client";

import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { ProductSizeChoices } from "@/components/forms/ProductSizeChoices";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api/apiRequest";
import { useSizesOfProductCode } from "@/lib/api/hooks/useSizesOfProductCode";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import type { InventoryItemResponse } from "../types/inventoryTypes";

// The "Bar Code / Product Name" box of the entry screens (docx 4.16, 5.7, 5.9): a scanned or typed barcode finds the size at once; a product code lists its items;
// anything else is searched by product name and the person picks the item from the answer. The stock shown is the stock of the working store.
export function InventoryItemPicker({
  storeId,
  searchPath,
  onItemChosen,
  isDisabled = false,
}: {
  storeId: string;
  searchPath: string;
  onItemChosen: (item: InventoryItemResponse) => void;
  isDisabled?: boolean;
}) {
  const { translateMessage } = useTranslation();
  const [text, setText] = useState("");
  const [results, setResults] = useState<InventoryItemResponse[]>([]);
  const [message, setMessage] = useErrorMessage();
  const [isBusy, setIsBusy] = useState(false);
  const { sizes, resolveBarcode, clearSizes } = useSizesOfProductCode();

  function chooseItem(item: InventoryItemResponse) {
    onItemChosen(item);
    setText("");
    setResults([]);
    setMessage(undefined);
    clearSizes();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim() !== "") void findItem(text.trim());
  }

  async function findItem(typedText: string) {
    setIsBusy(true);
    setMessage(undefined);
    setResults([]);
    const barcode = await resolveBarcode(typedText);
    if (barcode === null) {
      setIsBusy(false);
      return;
    }
    // The search finds barcodes too, so one request answers a scan and a name, and a name is never a failed barcode lookup.
    const found = await apiRequest<InventoryItemResponse[]>(searchPath, { query: { storeId, searchText: barcode } });
    setIsBusy(false);
    if (!found.ok) return setMessage(found.problem.message);
    if (found.data.length === 0) return setMessage(translateMessage("inventory.picker.nothingFound"));
    const sameLetters = found.data.filter((item) => item.barcode.toLowerCase() === barcode.toLowerCase());
    const scanned = found.data.find((item) => item.barcode === barcode) ?? (sameLetters.length === 1 ? sameLetters[0] : undefined);
    if (scanned) return chooseItem(scanned);
    if (found.data.length === 1) return chooseItem(found.data[0]);
    setResults(found.data);
  }

  return (
    <div className="space-y-2 print:hidden">
      <form onSubmit={handleSubmit} className="flex gap-2" role="search">
        <Input
          name="inventoryItemSearch"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={translateMessage("inventory.picker.placeholder")}
          aria-label={translateMessage("inventory.picker.label")}
          disabled={isDisabled || isBusy}
          autoComplete="off"
          dir="ltr"
        />
        <Button type="submit" variant="outline" disabled={isDisabled || isBusy || text.trim() === ""}>
          <Search />
          {translateMessage("inventory.picker.find")}
        </Button>
      </form>
      {message && <InlineNotice>{message}</InlineNotice>}
      <ProductSizeChoices sizes={sizes} onChosen={(barcode) => void findItem(barcode)} />
      {results.length > 0 && (
        <ul className="divide-y rounded-lg border" aria-label={translateMessage("inventory.picker.results")}>
          {results.map((item) => (
            <li key={item.variantId}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                onClick={() => chooseItem(item)}
              >
                <span>
                  {item.productName} <span className="text-muted-foreground">({translateMessage("inventory.common.size")} {item.sizeCode}{item.colorName ? `, ${item.colorName}` : ""})</span>
                </span>
                <span className="tabular-nums text-muted-foreground">{translateMessage("inventory.picker.inStock", { quantity: formatQuantity(item.stockQuantity) })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
