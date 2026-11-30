"use client";

import { Printer, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n/useTranslation";

// The bottom bar of New Sale and Exchange (docx 5.1): Description and the buttons Save, Save & Print and Reset. Printing uses the paper and language set for
// the store. Save & Print is only offered to people who may print.
export function SaleActionBar({
  description,
  onDescriptionChange,
  isSaving,
  mayPrint,
  onSave,
  onSaveAndPrint,
  onReset,
}: {
  description: string;
  onDescriptionChange: (description: string) => void;
  isSaving: boolean;
  mayPrint: boolean;
  onSave: () => void;
  onSaveAndPrint: () => void;
  onReset: () => void;
}) {
  const { translateMessage } = useTranslation();

  return (
    <div className="space-y-4 print:hidden" data-testid="sale-action-bar">
      <div className="max-w-2xl space-y-1.5">
        <Label htmlFor="field-sale-description">{translateMessage("sales.bottom.description")}</Label>
        <Input id="field-sale-description" value={description} maxLength={500} onChange={(event) => onDescriptionChange(event.target.value)} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={isSaving} onClick={onSave}>
          <Save />
          {translateMessage("sales.bottom.save")}
        </Button>
        {mayPrint && (
          <Button type="button" variant="secondary" disabled={isSaving} onClick={onSaveAndPrint}>
            <Printer />
            {translateMessage("sales.bottom.saveAndPrint")}
          </Button>
        )}
        <Button type="button" variant="outline" disabled={isSaving} onClick={onReset}>
          <RotateCcw />
          {translateMessage("sales.bottom.reset")}
        </Button>
      </div>
    </div>
  );
}
