"use client";

import { Plus, Trash2 } from "lucide-react";
import { FormField } from "@/components/forms/FormField";
import { NativeSelect } from "@/components/forms/NativeSelect";
import { WholeRupeeAmountField } from "@/components/forms/WholeRupeeAmountField";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import type { PaymentRowState } from "../hooks/useSaleEntryWorkspace";
import type { PaymentSplit } from "../logic/saleCalculations";
import { accountKindFor } from "../logic/storePaymentAccounts";
import {
  SalePaymentMethodCodes,
  type SalePaymentAccountResponse,
  type SalePaymentMethodCode,
  type SalePaymentMethodResponse,
} from "../types/saleTypes";

function Figure({ label, amount, isStrong = false }: { label: string; amount: number; isStrong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={isStrong ? "text-lg font-semibold tabular-nums" : "text-sm tabular-nums"} dir="ltr">
        {formatWholeRupees(amount)}
      </dd>
    </div>
  );
}

// Payment (docx 5.1: Paid Amount, Payment account, Cash Received, Cash Return). Every row is one payment the customer made: the method, the cash or bank
// account it goes into (shown only where the cashier chooses it), and the amount handed over. The change is worked out from the cash handed over and is
// given back out of the cash rows. Customers get no credit: the screen refuses a bill that is not paid in full.
export function SalePaymentPanel({
  paymentRows,
  onPaymentRowsChange,
  onAddPaymentRow,
  paymentAccounts,
  enabledMethods,
  amountDue,
  split,
  isDisabled = false,
  areAllMethodsOffered,
  isAccountShown,
}: {
  paymentRows: readonly PaymentRowState[];
  onPaymentRowsChange: (rows: PaymentRowState[]) => void;
  onAddPaymentRow: (methodCode: SalePaymentMethodCode, receivedAmount: number | null) => void;
  paymentAccounts: readonly SalePaymentAccountResponse[];
  enabledMethods: readonly SalePaymentMethodResponse[];
  // What the customer has to pay now: the net bill (New Sale) or the difference (Exchange).
  amountDue: number;
  split: PaymentSplit;
  isDisabled?: boolean;
  // true: one button per payment method of the store; false: a single "Add payment" button.
  areAllMethodsOffered: boolean;
  isAccountShown: boolean;
}) {
  const { translateMessage, languageCode } = useTranslation();
  const methods = enabledMethods.length > 0 ? enabledMethods : [{ code: SalePaymentMethodCodes.cash, displayNameEnglish: "Cash", displayNameUrdu: null }];

  function updateRow(rowKey: string, changes: Partial<PaymentRowState>) {
    onPaymentRowsChange(paymentRows.map((row) => (row.rowKey === rowKey ? { ...row, ...changes } : row)));
  }

  function accountsFor(methodCode: SalePaymentMethodCode) {
    return paymentAccounts.filter((account) => account.kindCode === accountKindFor(methodCode));
  }

  function methodName(method: SalePaymentMethodResponse) {
    return (languageCode === "ur" ? method.displayNameUrdu : null) || method.displayNameEnglish || translateMessage(`settings.paymentMethod.${method.code}`);
  }

  // A new payment starts with what is still unpaid.
  const unpaidAmount = amountDue > split.receivedAmount ? amountDue - split.receivedAmount : null;

  return (
    <div className="space-y-3" data-testid="sale-payment-panel">
      {areAllMethodsOffered && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={translateMessage("sales.payment.methods")}>
          {methods.map((method) => (
            <Button key={method.code} type="button" variant="outline" disabled={isDisabled} onClick={() => onAddPaymentRow(method.code, unpaidAmount)}>
              <Plus />
              {methodName(method)}
            </Button>
          ))}
        </div>
      )}
      {paymentRows.map((row, rowIndex) => (
        <div key={row.rowKey} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-lg border p-2">
          <FormField label={translateMessage("sales.payment.method")} name={`sale-payment-method-${rowIndex}`}>
            {(controlProps) => (
              <NativeSelect
                {...controlProps}
                value={row.paymentMethodCode}
                disabled={isDisabled}
                onChange={(event) => {
                  const methodCode = event.target.value as SalePaymentMethodCode;
                  const firstAccount = accountsFor(methodCode)[0];
                  updateRow(row.rowKey, { paymentMethodCode: methodCode, paymentAccountId: firstAccount?.accountId ?? "" });
                }}
              >
                {methods.map((method) => (
                  <option key={method.code} value={method.code}>
                    {methodName(method)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          {/* Last and full width, so the whole account name can be read. */}
          {isAccountShown && (
            <div className="order-last col-span-full">
              <FormField label={translateMessage("sales.payment.account")} name={`sale-payment-account-${rowIndex}`}>
                {(controlProps) => (
                  <NativeSelect {...controlProps} value={row.paymentAccountId} disabled={isDisabled} onChange={(event) => updateRow(row.rowKey, { paymentAccountId: event.target.value })}>
                    {accountsFor(row.paymentMethodCode).map((account) => (
                      <option key={account.accountId} value={account.accountId}>
                        {account.title}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
            </div>
          )}
          {/* The amount starts filled in; clicking it selects it, so typing the cash handed over replaces it. */}
          <div onClick={(event) => event.target instanceof HTMLInputElement && event.target.select()}>
            <WholeRupeeAmountField
              label={row.paymentMethodCode === SalePaymentMethodCodes.cash ? translateMessage("sales.payment.cashReceived") : translateMessage("sales.payment.amountReceived")}
              name={`sale-payment-amount-${rowIndex}`}
              value={row.receivedAmount}
              isDisabled={isDisabled}
              onValueChange={(receivedAmount) => updateRow(row.rowKey, { receivedAmount })}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isDisabled}
            aria-label={translateMessage("sales.payment.removeRow")}
            onClick={() => onPaymentRowsChange(paymentRows.filter((other) => other.rowKey !== row.rowKey))}
          >
            <Trash2 />
          </Button>
          {/* Without an account the amount cannot be booked, and with the account field hidden nothing else would show why. */}
          {accountsFor(row.paymentMethodCode).length === 0 && (
            <div className="order-last col-span-full">
              <InlineNotice tone={ToneNames.danger}>{translateMessage("sales.payment.noAccount")}</InlineNotice>
            </div>
          )}
          {row.paymentMethodCode !== SalePaymentMethodCodes.cash && (
            <div className="col-span-full">
              <Input
                aria-label={translateMessage("sales.payment.reference")}
                placeholder={translateMessage("sales.payment.reference")}
                value={row.referenceNumber}
                disabled={isDisabled}
                dir="ltr"
                onChange={(event) => updateRow(row.rowKey, { referenceNumber: event.target.value })}
              />
            </div>
          )}
        </div>
      ))}

      {/* A new row starts as cash; the method can then be changed. */}
      {!areAllMethodsOffered && (
        <Button type="button" variant="outline" disabled={isDisabled} onClick={() => onAddPaymentRow(SalePaymentMethodCodes.cash, unpaidAmount)}>
          <Plus />
          {translateMessage("sales.payment.addRow")}
        </Button>
      )}

      <dl className="space-y-1 rounded-lg bg-muted/50 p-3">
        <Figure label={translateMessage("sales.payment.paidAmount")} amount={split.keptAmount} />
        <Figure label={translateMessage("sales.payment.cashReceivedTotal")} amount={split.receivedAmount} />
        <Figure label={translateMessage("sales.payment.cashReturn")} amount={split.changeAmount} isStrong />
      </dl>
      {!split.isChangeCoveredByCash && <InlineNotice tone={ToneNames.warning}>{translateMessage("sales.payment.changeNeedsCash")}</InlineNotice>}
    </div>
  );
}
