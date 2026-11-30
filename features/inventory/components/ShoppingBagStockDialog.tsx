"use client";

import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useState, type FormEvent } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { TextInputField } from "@/components/forms/TextInputField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/api/apiRequest";
import { createClientTransactionId } from "@/lib/api/sendApiRequest";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { showToast } from "@/lib/toast/toastStore";
import type { ChangeShoppingBagStockRequest, ShoppingBagStockResponse } from "../types/inventoryTypes";

const NOTE_MAXIMUM_LENGTH = 200;

// Puts bags into a store's stock, or takes them out (which needs a reason). Mount it only while it is open: each opening is one change, and a retry
// of the same opening sends the same client transaction id, so the count changes once.
export function ShoppingBagStockDialog({ store, isRemoval, onClose, onSaved }: { store: ShoppingBagStockResponse; isRemoval: boolean; onClose: () => void; onSaved: () => void }) {
  const { translateMessage } = useTranslation();
  const [clientTransactionId] = useState(createClientTransactionId);
  const [quantityText, setQuantityText] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useErrorMessage();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(quantityText);
    if (!Number.isInteger(quantity) || quantity < 1) return setErrorMessage(translateMessage("inventory.bags.quantityRequired"));
    if (isRemoval && note.trim() === "") return setErrorMessage(translateMessage("inventory.bags.reasonRequired"));
    const body: ChangeShoppingBagStockRequest = { storeId: store.storeId, quantity, note: note.trim() || null, clientTransactionId };
    setIsSaving(true);
    setErrorMessage(undefined);
    const result = await apiRequest<ShoppingBagStockResponse>(isRemoval ? ApiEndpoints.inventory.shoppingBags.removals : ApiEndpoints.inventory.shoppingBags.additions, {
      method: "POST",
      body,
      idempotencyKey: clientTransactionId,
    });
    setIsSaving(false);
    if (!result.ok) return setErrorMessage(result.problem.message);
    showToast(translateMessage(isRemoval ? "inventory.bags.removed" : "inventory.bags.added", { count: result.data.quantityOnHand }), ToneNames.success);
    onSaved();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{translateMessage(isRemoval ? "inventory.bags.removeTitle" : "inventory.bags.addTitle", { store: store.storeName })}</DialogTitle>
            <DialogDescription>{translateMessage(isRemoval ? "inventory.bags.removeDescription" : "inventory.bags.addDescription")}</DialogDescription>
          </DialogHeader>
          <FormResultNotice errorMessage={errorMessage} />
          <TextInputField label={translateMessage("inventory.bags.quantity")} name="shoppingBagQuantity" type="number" inputMode="numeric" min={1} step={1} dir="ltr" required autoFocus value={quantityText} onChange={(event) => setQuantityText(event.target.value)} />
          <TextInputField label={translateMessage(isRemoval ? "inventory.bags.reason" : "inventory.bags.note")} name="shoppingBagNote" required={isRemoval} maxLength={NOTE_MAXIMUM_LENGTH} value={note} onChange={(event) => setNote(event.target.value)} />
          <DialogFooter>
            <Button type="submit" disabled={isSaving}>
              {translateMessage(isRemoval ? "inventory.bags.remove" : "inventory.bags.add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
