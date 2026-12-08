"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaymentMethodCodes } from "@/lib/constants/settingsCodes";
import { SettingsLimits } from "@/lib/constants/settingsLimits";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { PaymentMethodSetting, PaymentMethodsSettings } from "@/lib/types/settings";
import { SettingsFormCard } from "./SettingsFormCard";
import type { SettingsFormProps } from "./SettingsSection";

const isBuiltIn = (code: string) => (PaymentMethodCodes as readonly string[]).includes(code);

// The code a new method is stored under: its name in capitals, or CUSTOM_<n> when that gives nothing usable or is taken.
function codeFor(name: string, taken: readonly string[]): string {
  const fromName = name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 30);
  if (fromName.length >= 2 && !taken.includes(fromName)) return fromName;
  let number = 1;
  while (taken.includes(`CUSTOM_${number}`)) number += 1;
  return `CUSTOM_${number}`;
}

// Which payment methods the company offers: add one (JazzCash, EasyPaisa ...), switch each on or off, give it a display name (English and Urdu)
// and an order. The built-in methods stay in the list; the added ones can be removed.
export function PaymentMethodsForm({
  values: initialValues,
  isStored,
  canEdit,
  isSaving,
  errorMessage,
  successMessage,
  onSave,
}: SettingsFormProps<PaymentMethodsSettings>) {
  const { translateMessage } = useTranslation();
  const [methods, setMethods] = useState<PaymentMethodSetting[]>(initialValues.methods);

  const [newName, setNewName] = useState("");
  const trimmedName = newName.trim();
  const isNameTaken = methods.some((method) => (method.displayNameEnglish ?? "").trim().toLowerCase() === trimmedName.toLowerCase());

  function addMethod() {
    if (!trimmedName || isNameTaken) return;
    setMethods((current) => [
      ...current,
      {
        code: codeFor(trimmedName, current.map((method) => method.code)),
        isEnabled: true,
        displayNameEnglish: trimmedName,
        displayNameUrdu: null,
        sortOrder: Math.min(Math.max(-1, ...current.map((method) => method.sortOrder)) + 1, SettingsLimits.paymentMethodSortOrderMaximum),
      },
    ]);
    setNewName("");
  }

  function updateMethod(code: string, changes: Partial<PaymentMethodSetting>) {
    setMethods((current) => current.map((method) => (method.code === code ? { ...method, ...changes } : method)));
  }

  return (
    <SettingsFormCard
      title={translateMessage("settings.paymentMethods.formTitle")}
      description={translateMessage("settings.paymentMethods.formDescription")}
      isStored={isStored}
      canEdit={canEdit}
      isSaving={isSaving}
      errorMessage={errorMessage}
      successMessage={successMessage}
      note={translateMessage("settings.paymentMethods.note")}
      onSubmit={() =>
        void onSave({
          methods: methods.map((method) => ({
            ...method,
            displayNameEnglish: method.displayNameEnglish?.trim() ? method.displayNameEnglish.trim() : null,
            displayNameUrdu: method.displayNameUrdu?.trim() ? method.displayNameUrdu.trim() : null,
          })),
        })
      }
    >
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <Input
            className="max-w-xs"
            aria-label={translateMessage("settings.paymentMethods.newName")}
            placeholder={translateMessage("settings.paymentMethods.newName")}
            value={newName}
            maxLength={SettingsLimits.paymentMethodDisplayNameMaximumLength}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              addMethod();
            }}
          />
          <Button type="button" variant="outline" disabled={!trimmedName || isNameTaken} onClick={addMethod}>
            <Plus />
            {translateMessage("settings.paymentMethods.add")}
          </Button>
        </div>
      )}
      <div className="overflow-x-auto sm:col-span-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{translateMessage("settings.paymentMethods.method")}</TableHead>
              <TableHead>{translateMessage("settings.paymentMethods.enabled")}</TableHead>
              <TableHead>{translateMessage("settings.paymentMethods.englishName")}</TableHead>
              <TableHead>{translateMessage("settings.paymentMethods.urduName")}</TableHead>
              <TableHead>{translateMessage("settings.paymentMethods.sortOrder")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {methods.map((method) => {
              const methodLabel = isBuiltIn(method.code)
                ? translateMessage(`settings.paymentMethod.${method.code}` as "settings.paymentMethod.CASH")
                : method.displayNameEnglish || method.code;
              return (
                <TableRow key={method.code}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {methodLabel}
                      {canEdit && !isBuiltIn(method.code) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`${translateMessage("settings.paymentMethods.remove")}: ${methodLabel}`}
                          onClick={() => setMethods((current) => current.filter((other) => other.code !== method.code))}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Checkbox
                      aria-label={`${methodLabel}: ${translateMessage("settings.paymentMethods.enabled")}`}
                      checked={method.isEnabled}
                      onCheckedChange={(checked) => updateMethod(method.code, { isEnabled: checked === true })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      aria-label={`${methodLabel}: ${translateMessage("settings.paymentMethods.englishName")}`}
                      value={method.displayNameEnglish ?? ""}
                      maxLength={SettingsLimits.paymentMethodDisplayNameMaximumLength}
                      onChange={(event) => updateMethod(method.code, { displayNameEnglish: event.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      aria-label={`${methodLabel}: ${translateMessage("settings.paymentMethods.urduName")}`}
                      dir="rtl"
                      value={method.displayNameUrdu ?? ""}
                      maxLength={SettingsLimits.paymentMethodDisplayNameMaximumLength}
                      onChange={(event) => updateMethod(method.code, { displayNameUrdu: event.target.value })}
                    />
                  </TableCell>
                  <TableCell className="w-28">
                    <Input
                      aria-label={`${methodLabel}: ${translateMessage("settings.paymentMethods.sortOrder")}`}
                      type="number"
                      dir="ltr"
                      min={0}
                      max={SettingsLimits.paymentMethodSortOrderMaximum}
                      value={method.sortOrder}
                      onChange={(event) => updateMethod(method.code, { sortOrder: Number(event.target.value) })}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </SettingsFormCard>
  );
}
