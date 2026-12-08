"use client";

import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { History, Pencil, ReceiptText, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ServerPaginatedDataGrid } from "@/components/data/ServerPaginatedDataGrid";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { StatusBadge } from "@/components/feedback/StatusBadge";
import { FormField } from "@/components/forms/FormField";
import { NativeSelect } from "@/components/forms/NativeSelect";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api/apiRequest";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { ToneNames } from "@/lib/design/semanticTones";
import type { MessageKey } from "@/lib/i18n/messageKeys";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useIsSingleStoreUser } from "@/lib/session/useIsSingleStoreUser";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { showToast } from "@/lib/toast/toastStore";
import type { StoreSummaryResponse } from "@/lib/types/store";
import { useFocusSearchWithControlF } from "@/features/masterData/hooks/useFocusSearchWithControlF";
import { SaleCustomerHistoryDialog } from "@/features/sales/components/SaleCustomerHistoryDialog";
import type { MasterListOptionResponse } from "@/features/masterData/types/masterListTypes";
import { formatContactBalance } from "../logic/contactBalanceFormatting";
import type { ContactScreenConfig } from "../types/contactScreenConfig";
import { ContactStatusCodes, CustomerTypeCodes, type ContactListItemResponse } from "../types/contactTypes";

// The View screen of customers, vendors and staff: search, open the account detail, edit and delete. It filters by status
// (by city where the config shows it, and by store for staff). A screen that edits in a dialog passes onEditContact (otherwise Edit opens the edit page of the config) and raises
// refreshSignal after a save.
export function ContactListPage({
  config,
  onEditContact,
  toolbarActions,
  refreshSignal = 0,
}: {
  config: ContactScreenConfig;
  onEditContact?: (contactId: string) => void;
  toolbarActions?: ReactNode;
  refreshSignal?: number;
}) {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const router = useRouter();
  const prefix = config.messagePrefix;
  const text = (suffix: string) => translateMessage(`${prefix}.${suffix}` as MessageKey);
  const containerReference = useRef<HTMLDivElement>(null);
  useFocusSearchWithControlF(containerReference);
  const [cityId, setCityId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [statusCode, setStatusCode] = useState("");
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [toDelete, setToDelete] = useState<ContactListItemResponse | null>(null);
  const [historyOf, setHistoryOf] = useState<ContactListItemResponse | null>(null);
  const [message, setMessage] = useErrorMessage();

  const isStaff = config.kind === "staff";
  const isSingleStoreUser = useIsSingleStoreUser();
  const cities = useApiQuery<MasterListOptionResponse[]>(ApiEndpoints.masterData.optionsOfList(ApiEndpoints.masterData.cities), { enabled: config.isCityShown });
  const stores = useApiQuery<StoreSummaryResponse[]>(ApiEndpoints.stores.listAccessibleStores, { enabled: isStaff });
  const mayEdit = hasPermission(config.permissions.edit);
  const mayDelete = hasPermission(config.permissions.remove);
  const mayOpenDetail = config.routes.accountDetail !== undefined && hasPermission(config.permissions.accountDetailView);
  const hasPurchaseHistory = config.endpoints.purchaseHistory !== undefined;
  const mayOpenHistory = hasPurchaseHistory && config.permissions.purchaseHistoryView !== undefined && hasPermission(config.permissions.purchaseHistoryView);

  function editContact(contactId: string) {
    if (onEditContact) onEditContact(contactId);
    else if (config.routes.editContact) router.push(config.routes.editContact(contactId));
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const result = await apiRequest<void>(config.endpoints.byId(toDelete.id), { method: "DELETE" });
    if (!result.ok) setMessage(result.problem.message);
    else {
      setMessage(undefined);
      showToast(translateMessage("masterData.toast.deleted"), ToneNames.success);
      setRefreshCounter((counter) => counter + 1);
    }
    setToDelete(null);
  }

  const columns = useMemo<DataGridColumn<ContactListItemResponse>[]>(
    () => {
      const words = { receivable: translateMessage(`${prefix}.balance.receivable` as MessageKey), payable: translateMessage(`${prefix}.balance.payable` as MessageKey) };
      const label = (suffix: string) => translateMessage(`${prefix}.${suffix}` as MessageKey);
      const result: DataGridColumn<ContactListItemResponse>[] = [
        { key: "name", header: label("field.name"), isSortable: true, render: (row) => row.name },
        { key: "phone", header: label("field.phone"), isSecondary: true, render: (row) => <span dir="ltr">{row.phone ?? ""}</span> },
      ];
      if (config.isCityShown) {
        result.push({ key: "cityName", header: label("field.city"), isSecondary: true, render: (row) => row.cityName ?? "" });
      }
      if (config.areCodeAndBalanceShown) {
        result.unshift({ key: "code", header: label("field.code"), isSortable: true, render: (row) => <span dir="ltr">{row.code}</span> });
      }
      if (config.kind === "customer") {
        result.push({ key: "cnic", header: label("field.cnic"), isSecondary: true, render: (row) => <span dir="ltr">{row.cnic ?? ""}</span> });
        result.push({ key: "customerTypeCode", header: label("field.customerType"), render: (row) => label(row.customerTypeCode === CustomerTypeCodes.special ? "type.premium" : "type.regular") });
      }
      if (isStaff) {
        result.push({ key: "designation", header: label("field.designation"), isSecondary: true, render: (row) => row.designation ?? "" });
        result.push({ key: "storeName", header: label("field.store"), isSecondary: true, render: (row) => row.storeName ?? "" });
      }
      if (config.kind === "vendor") {
        result.push({ key: "creditLimit", header: label("field.creditLimit"), isSecondary: true, alignment: "end", render: (row) => (row.creditLimit === null || row.creditLimit === undefined ? "" : formatWholeRupees(row.creditLimit)) });
      }
      if (config.areCodeAndBalanceShown) {
        result.push({ key: "balance", header: label("field.balance"), isSortable: true, alignment: "end", render: (row) => formatContactBalance(row.balanceAmount ?? 0, words) });
      }
      if (!hasPurchaseHistory) {
        result.push({ key: "statusCode", header: label("field.status"), render: (row) => <StatusBadge statusCode={row.statusCode} /> });
      } else if (mayOpenHistory) {
        result.push({
          key: "history",
          header: label("column.history"),
          render: (row) => (
            <Button type="button" variant="outline" size="sm" onClick={() => setHistoryOf(row)}>
              <History /> {label("column.history")}
            </Button>
          ),
        });
      }
      result.push(
        {
          key: "actions",
          header: translateMessage("masterData.column.actions"),
          alignment: "end",
          render: (row) => (
            <div className="flex justify-end gap-1">
              {mayOpenDetail && (
                <Button type="button" variant="ghost" size="icon-sm" aria-label={label("action.accountDetail")} onClick={() => router.push(`${config.routes.accountDetail}?${config.ledgerContactQueryName}=${row.id}&contactName=${encodeURIComponent(isStaff ? row.name : [row.code, row.name].filter(Boolean).join(" "))}`)}>
                  <ReceiptText />
                </Button>
              )}
              {mayEdit && (
                <Button type="button" variant="ghost" size="icon-sm" aria-label={translateMessage("masterData.action.edit")} onClick={() => editContact(row.id)}>
                  <Pencil />
                </Button>
              )}
              {mayDelete && (
                <Button type="button" variant="ghost" size="icon-sm" aria-label={translateMessage("masterData.action.delete")} onClick={() => setToDelete(row)}>
                  <Trash2 />
                </Button>
              )}
            </div>
          ),
        },
      );
      return result;
    },
    // editContact only reads the callback, the config and the router.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translateMessage, prefix, config, isStaff, mayEdit, mayDelete, mayOpenDetail, hasPurchaseHistory, mayOpenHistory, router, onEditContact],
  );

  const titleKey = config.titleMessageKeys.viewContacts as MessageKey;
  return (
    <div ref={containerReference} className="space-y-6">
      <PageHeader title={translateMessage(titleKey)} subtitle={text("manage.subtitle")} />
      <FormResultNotice errorMessage={message} />
      <SectionCard isPadded={false}>
        <ServerPaginatedDataGrid<ContactListItemResponse>
          filterFields={
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {config.isCityShown && (
                  <FormField label={text("field.city")} name="cityFilter">
                    {(controlProps) => (
                      <NativeSelect {...controlProps} value={cityId} onChange={(event) => setCityId(event.target.value)}>
                        <option value="">{text("filter.allCities")}</option>
                        {(cities.data ?? []).map((city) => (
                          <option key={city.id} value={city.id}>{city.name}</option>
                        ))}
                      </NativeSelect>
                    )}
                  </FormField>
                )}
                {isStaff && !isSingleStoreUser && (
                  <FormField label={text("field.store")} name="storeFilter">
                    {(controlProps) => (
                      <NativeSelect {...controlProps} value={storeId} onChange={(event) => setStoreId(event.target.value)}>
                        <option value="">{text("filter.allStores")}</option>
                        {(stores.data ?? []).map((store) => (
                          <option key={store.id} value={store.id}>{store.name}</option>
                        ))}
                      </NativeSelect>
                    )}
                  </FormField>
                )}
                <FormField label={text("field.status")} name="statusFilter">
                  {(controlProps) => (
                    <NativeSelect {...controlProps} value={statusCode} onChange={(event) => setStatusCode(event.target.value)}>
                      <option value="">{text("filter.anyStatus")}</option>
                      <option value={ContactStatusCodes.active}>{translateMessage("common.status.active")}</option>
                      <option value={ContactStatusCodes.inactive}>{translateMessage("common.status.inactive")}</option>
                    </NativeSelect>
                  )}
                </FormField>
              </div>
            </div>
          }
          path={config.endpoints.list}
          columns={columns}
          getRowKey={(row) => row.id}
          caption={translateMessage(titleKey)}
          emptyTitle={text("empty.title")}
          emptyText={text("empty.text")}
          filters={{ cityId: cityId || undefined, storeId: storeId || undefined, statusCode: statusCode || undefined }}
          refreshKey={refreshCounter + refreshSignal}
          onRowOpen={mayEdit ? (row) => editContact(row.id) : undefined}
          toolbarActions={toolbarActions}
          searchPlaceholder={text("search.placeholder")}
          offlineCacheName={config.offlineCacheName}
        />
      </SectionCard>
      {historyOf && config.endpoints.purchaseHistory && (
        <SaleCustomerHistoryDialog path={config.endpoints.purchaseHistory(historyOf.id)} customerName={historyOf.name} onClose={() => setHistoryOf(null)} />
      )}
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
