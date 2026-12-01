"use client";

import { useState, type FormEvent } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { TextInputField } from "@/components/forms/TextInputField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/api/apiRequest";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { showToast } from "@/lib/toast/toastStore";
import type { StockAuditResponse } from "../types/inventoryTypes";

const REASON_MAXIMUM_LENGTH = 200;

// The owner returns a counted audit with the reason. Mount it only while it is open.
export function SendBackStockAuditDialog({ audit, onClose, onSentBack }: Readonly<{ audit: StockAuditResponse; onClose: () => void; onSentBack: () => void }>) {
  const { translateMessage } = useTranslation();
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useErrorMessage();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reason.trim() === "") return setErrorMessage(translateMessage("inventory.audit.sendBack.reasonRequired"));
    setIsSaving(true);
    setErrorMessage(undefined);
    const result = await apiRequest<StockAuditResponse>(ApiEndpoints.inventory.stockAudits.sendBack(audit.id), { method: "POST", body: { reason: reason.trim() } });
    setIsSaving(false);
    if (!result.ok) return setErrorMessage(result.problem.message);
    showToast(translateMessage("inventory.audit.sentBack", { number: audit.documentNumber }), ToneNames.success);
    onSentBack();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{translateMessage("inventory.audit.sendBack.title", { number: audit.documentNumber })}</DialogTitle>
            <DialogDescription>{translateMessage("inventory.audit.sendBack.text")}</DialogDescription>
          </DialogHeader>
          <FormResultNotice errorMessage={errorMessage} />
          <TextInputField label={translateMessage("inventory.audit.sendBack.reason")} name="auditSendBackReason" required autoFocus maxLength={REASON_MAXIMUM_LENGTH} value={reason} onChange={(event) => setReason(event.target.value)} />
          <DialogFooter>
            <Button type="submit" disabled={isSaving}>
              {translateMessage("inventory.audit.sendBack")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
