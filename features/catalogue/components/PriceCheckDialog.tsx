"use client";

import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { Tag } from "lucide-react";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { FormResultNotice, InlineNotice } from "@/components/feedback/InlineNotice";
import { FormField } from "@/components/forms/FormField";
import { ProductSizeChoices } from "@/components/forms/ProductSizeChoices";
import { SearchableSelect } from "@/components/forms/SearchableSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAccessibleStores } from "@/features/accounting/hooks/useAccessibleStores";
import { apiRequest } from "@/lib/api/apiRequest";
import { useSizesOfProductCode } from "@/lib/api/hooks/useSizesOfProductCode";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatPercentage, formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { useWorkingStoreId } from "@/lib/session/useWorkingStoreId";
import type { VariantPriceLookupResponse } from "../types/catalogueTypes";

function DetailRow({ label, value, isEmphasised = false }: Readonly<{ label: string; value: string; isEmphasised?: boolean }>) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={isEmphasised ? "text-2xl font-semibold tabular-nums" : "font-medium tabular-nums"}>{value}</dd>
    </div>
  );
}

// The content of the dialog; it starts empty, with the store the person works in, every time the dialog opens.
function PriceCheckForm({ barcodeReference }: Readonly<{ barcodeReference: RefObject<HTMLInputElement | null> }>) {
  const { translateMessage } = useTranslation();
  const workingStoreId = useWorkingStoreId();
  const { stores } = useAccessibleStores();
  // The head office holds no stock and has no store prices, so it is not offered.
  const storeOptions = stores.filter((store) => !store.isHeadOffice && store.isActive).map((store) => ({ value: store.id, label: store.name, description: store.code }));
  const [barcode, setBarcode] = useState("");
  const [storeId, setStoreId] = useState<string | null>(workingStoreId);
  const [isLooking, setIsLooking] = useState(false);
  const [errorMessage, setErrorMessage] = useErrorMessage();
  const { sizes, resolveBarcode } = useSizesOfProductCode();
  const [lookup, setLookup] = useState<VariantPriceLookupResponse | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (barcode.trim() === "") return setErrorMessage(translateMessage("catalogue.priceCheck.barcodeRequired"));
    void checkPrice(barcode.trim());
  }

  async function checkPrice(code: string) {
    setIsLooking(true);
    setErrorMessage(undefined);
    const barcodeToCheck = await resolveBarcode(code);
    if (barcodeToCheck === null) {
      setLookup(null);
    } else {
      const result = await apiRequest<VariantPriceLookupResponse>(ApiEndpoints.products.priceCheck, { query: { barcode: barcodeToCheck, storeId: storeId ?? undefined } });
      setLookup(result.ok ? result.data : null);
      if (!result.ok) setErrorMessage(result.problem.message);
    }
    setIsLooking(false);
    barcodeReference.current?.select();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" noValidate>
        <FormField label={translateMessage("catalogue.field.barcode")} name="cataloguePriceCheckBarcode">
          {(controlProps) => (
            <Input {...controlProps} ref={barcodeReference} dir="ltr" autoComplete="off" value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder={translateMessage("catalogue.priceCheck.scanHint")} />
          )}
        </FormField>
        <FormField label={translateMessage("catalogue.filter.store")} name="cataloguePriceCheckStore">
          {(controlProps) => (
            <SearchableSelect {...controlProps} options={storeOptions} value={storeId} isClearable placeholder={translateMessage("catalogue.priceCheck.noStore")} onValueChange={setStoreId} />
          )}
        </FormField>
        <Button type="submit" disabled={isLooking}>
          {translateMessage("catalogue.priceCheck.check")}
        </Button>
      </form>
      <FormResultNotice errorMessage={errorMessage} />
      <ProductSizeChoices sizes={sizes} onChosen={(code) => void checkPrice(code)} />
      {lookup && (
        <section className="rounded-lg border p-3">
          <h3 className="text-base font-semibold">{lookup.productName}</h3>
          <p className="text-sm text-muted-foreground">
            {`${lookup.productCode} · ${translateMessage("catalogue.field.size")} ${lookup.sizeCode}${lookup.colorName ? ` · ${lookup.colorName}` : ""}${lookup.brandName ? ` · ${lookup.brandName}` : ""}`}
          </p>
          <dl>
            <DetailRow label={translateMessage("catalogue.field.barcode")} value={lookup.barcode} />
            <DetailRow label={translateMessage("catalogue.field.stock")} value={formatQuantity(lookup.stockQuantity)} />
            <DetailRow label={translateMessage("catalogue.priceCheck.listPrice")} value={formatWholeRupees(lookup.listPrice)} />
            {lookup.storeId && <DetailRow label={translateMessage("catalogue.priceCheck.storePrice")} value={formatWholeRupees(lookup.storePrice)} />}
            <DetailRow label={translateMessage("catalogue.field.discountPercent")} value={lookup.discountPercent === null ? translateMessage("common.notAvailable") : formatPercentage(lookup.discountPercent)} />
            <DetailRow label={translateMessage("catalogue.field.discountAmount")} value={formatWholeRupees(lookup.discountAmount)} />
            <DetailRow label={translateMessage("catalogue.priceCheck.effectivePrice")} value={formatWholeRupees(lookup.effectiveSalePrice)} isEmphasised />
          </dl>
          {lookup.isPriceInConflict && (
            <div className="mt-3">
              <InlineNotice tone={ToneNames.warning}>{translateMessage("catalogue.priceCheck.conflict")}</InlineNotice>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// Check Price (docx 4.5), a button of the application header that opens a dialog, so a price can be looked up from any screen without leaving it:
// scan or type a barcode and see the price the till would charge (list price, the store's own price, discount and the price after it). The
// barcode field takes the focus and is selected after every lookup, so the next scan replaces it. Shown only to people with the permission.
export function PriceCheckButton() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const [isOpen, setIsOpen] = useState(false);
  const barcodeReference = useRef<HTMLInputElement>(null);
  if (!hasPermission(PermissionCodes.PRODUCTS.PRICE_CHECK.VIEW)) return null;
  const title = translateMessage("catalogue.priceCheck.title");
  return (
    <>
      <Button type="button" variant="outline" size="sm" aria-label={title} title={title} onClick={() => setIsOpen(true)}>
        <Tag />
        <span className="hidden sm:inline">{title}</span>
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" initialFocus={barcodeReference}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{translateMessage("catalogue.priceCheck.subtitle")}</DialogDescription>
          </DialogHeader>
          <PriceCheckForm barcodeReference={barcodeReference} />
        </DialogContent>
      </Dialog>
    </>
  );
}
