"use client";

import { Printer, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { DateField, isValidIsoDate } from "@/components/forms/DateField";
import { TextInputField } from "@/components/forms/TextInputField";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest } from "@/lib/api/apiRequest";
import { createClientTransactionId } from "@/lib/api/sendApiRequest";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { showToast } from "@/lib/toast/toastStore";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { todayAsIsoDate } from "@/features/accounting/logic/reportDates";
import { ChooseStoreNotice } from "@/features/inventory/components/ChooseStoreNotice";
import { InventoryItemPicker } from "@/features/inventory/components/InventoryItemPicker";
import { useInventoryWorkingStore } from "@/features/inventory/hooks/useInventoryWorkingStore";
import { PurchaseReturnDetailCard } from "../components/PurchaseReturnDetailCard";
import { VendorPicker } from "../components/VendorPicker";
import {
  MAXIMUM_RETURN_LINES,
  addItemToReturnLines,
  changeReturnQuantity,
  findReturnProblems,
  toReturnLineRequests,
  totalReturnQuantity,
  type ReturnEntryLine,
  type ReturnProblem,
} from "../logic/purchaseReturnLines";
import type { CreatePurchaseReturnRequest, PurchaseReturnResponse, VendorLookupItemResponse } from "../types/purchaseReturnTypes";

// Purchase Return: scan or search the items that go back to a vendor, type the quantities and save. The stock of the working store goes down and the vendor is
// credited at the average cost (the server works that out). The transaction id is made once per document and kept until it is saved, so pressing Save twice
// (or a retry after a lost answer) posts one document.
export function PurchaseReturnPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const { storeId, storeName } = useInventoryWorkingStore();
  const transactionIdReference = useRef(createClientTransactionId());
  const [vendor, setVendor] = useState<VendorLookupItemResponse | null>(null);
  const [lines, setLines] = useState<ReturnEntryLine[]>([]);
  const [returnDate, setReturnDate] = useState(todayAsIsoDate());
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [lastPosted, setLastPosted] = useState<PurchaseReturnResponse>();
  const [errorMessage, setErrorMessage] = useErrorMessage();
  const mayAdd = hasPermission(PermissionCodes.INVOICE.PURCHASE_RETURN.ADD) && hasPermission(PermissionCodes.RESTRICTED_OPERATIONS.PURCHASES.PURCHASE_CREATE);

  function describeProblem(problem: ReturnProblem): string {
    const parameters = { line: problem.lineNumber, maximum: MAXIMUM_RETURN_LINES };
    switch (problem.kind) {
      case "quantityMissing":
        return translateMessage("purchaseReturn.problem.quantityMissing", parameters);
      case "quantityTooLarge":
        return translateMessage("purchaseReturn.problem.quantityTooLarge", parameters);
      case "moreThanInStock":
        return translateMessage("purchaseReturn.problem.moreThanInStock", parameters);
      case "tooManyLines":
        return translateMessage("purchaseReturn.problem.tooManyLines", parameters);
    }
  }

  function reset() {
    setLines([]);
    setReference("");
    setNote("");
    setErrorMessage(undefined);
    transactionIdReference.current = createClientTransactionId();
  }

  async function handleSave() {
    if (storeId === null) return;
    setErrorMessage(undefined);
    if (vendor === null) return setErrorMessage(translateMessage("purchaseReturn.problem.noVendor"));
    if (lines.length === 0) return setErrorMessage(translateMessage("purchaseReturn.problem.noLines"));
    if (!isValidIsoDate(returnDate)) return setErrorMessage(translateMessage("fields.invalidDate"));
    const problems = findReturnProblems(lines);
    if (problems.length > 0) return setErrorMessage(describeProblem(problems[0]));

    setIsSaving(true);
    const request: CreatePurchaseReturnRequest = {
      storeId,
      vendorId: vendor.id,
      returnDate,
      clientTransactionId: transactionIdReference.current,
      vendorReference: reference.trim() === "" ? null : reference.trim(),
      note: note.trim() === "" ? null : note.trim(),
      lines: toReturnLineRequests(lines),
    };
    const result = await apiRequest<PurchaseReturnResponse>(ApiEndpoints.purchaseReturns.create, { method: "POST", body: request, idempotencyKey: transactionIdReference.current });
    setIsSaving(false);
    if (!result.ok) return setErrorMessage(result.problem.message);
    showToast(translateMessage("purchaseReturn.saved", { number: result.data.documentNumber }), "success");
    setLastPosted(result.data);
    reset();
  }

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("purchaseReturn.title")} subtitle={translateMessage("purchaseReturn.subtitle", { store: storeName })} />
      {storeId === null ? (
        <ChooseStoreNotice />
      ) : (
        <>
          {mayAdd && (
            <SectionCard>
              <div className="space-y-4">
                <VendorPicker name="purchaseReturnVendor" label={translateMessage("purchaseReturn.vendor")} vendor={vendor} onVendorChange={setVendor} isRequired />
                <div className="grid gap-4 sm:grid-cols-3">
                  <DateField label={translateMessage("inventory.common.date")} name="purchaseReturnDate" value={returnDate} onValueChange={setReturnDate} maximumIsoDate={todayAsIsoDate()} isRequired />
                  <TextInputField label={translateMessage("purchaseReturn.reference")} name="purchaseReturnReference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={100} />
                  <TextInputField label={translateMessage("purchaseReturn.note")} name="purchaseReturnNote" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
                </div>
                <InventoryItemPicker
                  storeId={storeId}
                  searchPath={ApiEndpoints.purchaseReturns.itemSearch}
                  onItemChosen={(item) => setLines((current) => addItemToReturnLines(current, item))}
                  isDisabled={isSaving}
                />
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{translateMessage("inventory.column.barcode")}</TableHead>
                      <TableHead>{translateMessage("inventory.column.product")}</TableHead>
                      <TableHead>{translateMessage("inventory.column.size")}</TableHead>
                      <TableHead className="text-end">{translateMessage("inventory.column.inStock")}</TableHead>
                      <TableHead className="w-28 text-end">{translateMessage("inventory.column.quantity")}</TableHead>
                      <TableHead className="w-10"><span className="sr-only">{translateMessage("inventory.common.remove")}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                          {translateMessage("purchaseReturn.empty")}
                        </TableCell>
                      </TableRow>
                    )}
                    {lines.map((line) => (
                      <TableRow key={line.variantId}>
                        <TableCell dir="ltr" className="text-start">{line.barcode}</TableCell>
                        <TableCell>{line.productName}</TableCell>
                        <TableCell>{line.sizeCode}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatQuantity(line.stockQuantity)}</TableCell>
                        <TableCell>
                          <Input
                            aria-label={translateMessage("inventory.column.quantity")}
                            inputMode="decimal"
                            dir="ltr"
                            className="text-end"
                            value={line.quantityText}
                            onChange={(event) => setLines((current) => changeReturnQuantity(current, line.variantId, event.target.value))}
                          />
                        </TableCell>
                        <TableCell>
                          <Button type="button" variant="ghost" size="icon" aria-label={translateMessage("inventory.common.remove")} onClick={() => setLines((current) => current.filter((candidate) => candidate.variantId !== line.variantId))}>
                            <Trash2 />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  {lines.length > 0 && (
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={4}>{translateMessage("inventory.column.totals")}</TableCell>
                        <TableCell className="text-end tabular-nums">{formatQuantity(totalReturnQuantity(lines))}</TableCell>
                        <TableCell />
                      </TableRow>
                    </TableFooter>
                  )}
                </Table>
                <FormResultNotice errorMessage={errorMessage} />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={handleSave} disabled={isSaving || lines.length === 0}>
                    {translateMessage("inventory.common.save")}
                  </Button>
                  <Button type="button" variant="outline" onClick={reset} disabled={isSaving}>
                    {translateMessage("inventory.common.reset")}
                  </Button>
                </div>
              </div>
            </SectionCard>
          )}
          {lastPosted && (
            <SectionCard
              title={translateMessage("purchaseReturn.lastPosted", { number: lastPosted.documentNumber })}
              action={
                hasPermission(PermissionCodes.INVOICE.PURCHASE_RETURN.PRINT) ? (
                  <Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}>
                    <Printer />
                    {translateMessage("inventory.common.print")}
                  </Button>
                ) : undefined
              }
            >
              <PrintedReportHeading title={translateMessage("purchaseReturn.lastPosted", { number: lastPosted.documentNumber })} />
              <PurchaseReturnDetailCard purchaseReturn={lastPosted} />
            </SectionCard>
          )}
        </>
      )}
    </div>
  );
}
