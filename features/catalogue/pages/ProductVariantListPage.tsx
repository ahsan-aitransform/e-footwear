"use client";

import { FilterDialog } from "@/components/data/FilterDialog";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { ServerPaginatedDataGrid } from "@/components/data/ServerPaginatedDataGrid";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { FormResultNotice, InlineNotice } from "@/components/feedback/InlineNotice";
import { WholeRupeeAmountField } from "@/components/forms/WholeRupeeAmountField";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useFocusSearchWithControlF } from "@/features/masterData/hooks/useFocusSearchWithControlF";
import { apiRequest } from "@/lib/api/apiRequest";
import { createClientTransactionId } from "@/lib/api/sendApiRequest";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { ApplicationRoutes } from "@/lib/constants/applicationRoutes";
import { RoleCodes } from "@/lib/constants/roleCodes";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { ToneNames } from "@/lib/design/semanticTones";
import type { MessageKey } from "@/lib/i18n/messageKeys";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { formatPercentage, formatQuantity } from "@/lib/money/quantityAndPercentage";
import { useCanViewMargin } from "@/lib/permissions/useCanViewMargin";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { useCurrentSession } from "@/lib/session/useSessionState";
import { showToast } from "@/lib/toast/toastStore";
import { useWorkingStoreId } from "@/lib/session/useWorkingStoreId";
import { CatalogueFilterFields, type CatalogueFilterFieldName } from "../components/CatalogueFilterFields";
import { ProductRowActionsMenu } from "../components/ProductRowActionsMenu";
import { ProductStatusBadge } from "../components/ProductStatusBadge";
import { useCatalogueLookups } from "../hooks/useCatalogueLookups";
import {
  type PriceChangeAppliedResponse,
  type ProductDiscountAppliedResponse,
  type ProductListFilterValues,
  type ProductVariantListItemResponse,
  type RemoveProductDiscountsRequest,
  type SetNewSalePriceRequest,
} from "../types/catalogueTypes";

export type ProductVariantListMode = "view" | "discounts" | "discountRemoval";

const modeSettings: Record<
  ProductVariantListMode,
  { path: string; titleKey: MessageKey; subtitleKey: MessageKey; cacheName: string; hasSelection: boolean; needsStore: boolean }
> = {
  view: { path: ApiEndpoints.products.variants, titleKey: "navigation.item.viewProducts", subtitleKey: "catalogue.view.subtitle", cacheName: "catalogueViewProducts", hasSelection: false, needsStore: false },
  discounts: { path: ApiEndpoints.products.variantsForDiscounts, titleKey: "navigation.item.productDiscounts", subtitleKey: "catalogue.productDiscounts.subtitle", cacheName: "catalogueProductDiscounts", hasSelection: true, needsStore: false },
  discountRemoval: { path: ApiEndpoints.products.variantsForDiscountRemoval, titleKey: "navigation.item.removeDiscountsAndReversePrice", subtitleKey: "catalogue.removeDiscounts.subtitle", cacheName: "catalogueRemoveDiscounts", hasSelection: true, needsStore: true },
};

const filterFields: readonly CatalogueFilterFieldName[] = ["storeId", "departmentId", "categoryId", "brandId", "genderId", "seasonId", "colorId", "priceBandId"];

// The only product fields a cashier sees on View Products (so no purchase price, among others).
const cashierColumnKeys: ReadonlySet<string> = new Set(["barcode", "productName", "sizeCode", "color", "stock", "salePrice", "discountAmount", "category", "brand"]);

// The product grid of three screens (docx 4.2 View Products, 4.10 Product Discounts, 4.12 Remove Discounts and Reverse Price): one
// row per size, with stock, prices, discount, net price, margin and markup. View edits or deletes a product, Product Discounts sets a
// new sale price for the ticked products, and Remove Discounts takes the discount rule off the ticked products in one store (and can
// put the previous sale price back). Embedded (as a tab of another screen) the grid has no page header of its own.
export function ProductVariantListPage({ mode, isEmbedded = false }: Readonly<{ mode: ProductVariantListMode; isEmbedded?: boolean }>) {
  const settings = modeSettings[mode];
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  const router = useRouter();
  const containerReference = useRef<HTMLDivElement>(null);
  useFocusSearchWithControlF(containerReference);
  const workingStoreId = useWorkingStoreId();

  const [filter, setFilter] = useState<ProductListFilterValues>({ storeId: workingStoreId ?? undefined });
  // The store of the list on screen. The actions below work on it, not on a store that was chosen but not searched yet.
  const [searchedStoreId, setSearchedStoreId] = useState(filter.storeId);
  // The price band of the list on screen: a new sale price then changes only the sizes in it.
  const [searchedPriceBandId, setSearchedPriceBandId] = useState(filter.priceBandId);
  const [onlyActive, setOnlyActive] = useState(false);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set());
  const [toDelete, setToDelete] = useState<ProductVariantListItemResponse | null>(null);
  const [newSalePrice, setNewSalePrice] = useState<number | null>(null);
  const [alsoRestorePrice, setAlsoRestorePrice] = useState(false);
  const [isConfirmingApply, setIsConfirmingApply] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useErrorMessage();
  const [resultMessage, setResultMessage] = useState<string>();

  const lookups = useCatalogueLookups(filter.departmentId);
  const mayEdit = hasPermission(PermissionCodes.PRODUCTS.NEW_PRODUCT.EDIT);
  const mayDelete = hasPermission(PermissionCodes.PRODUCTS.VIEW_PRODUCTS.DELETE);
  const mayApply = hasPermission(
    mode === "discounts" ? PermissionCodes.PRODUCTS.PRODUCT_DISCOUNTS.EDIT : PermissionCodes.PRODUCTS.REMOVE_DISCOUNTS_AND_REVERSE_PRICE.EDIT,
  );
  const canViewMargin = useCanViewMargin();
  const mayOpenProduct = hasPermission(PermissionCodes.PRODUCTS.NEW_PRODUCT.VIEW);
  const isCashier = useCurrentSession()?.roleCode === RoleCodes.cashierSalesman;
  // The View Products subtitle does not promise figures the person is not shown.
  const subtitleKey: MessageKey = mode === "view" && !canViewMargin ? "catalogue.view.subtitleWithoutMargin" : settings.subtitleKey;

  const selectedProductIds = useMemo(() => [...new Set([...selectedKeys].map((key) => key.split("|")[0]))], [selectedKeys]);
  const storeIsMissing = settings.needsStore && !searchedStoreId;

  const columns = useMemo<DataGridColumn<ProductVariantListItemResponse>[]>(() => {
    const marginColumns: DataGridColumn<ProductVariantListItemResponse>[] = [
      { key: "marginPercent", header: translateMessage("catalogue.field.marginPercent"), alignment: "end", isSecondary: true, render: (row) => (row.marginPercent === null ? "" : formatPercentage(row.marginPercent)) },
      { key: "markupPercent", header: translateMessage("catalogue.field.markupPercent"), alignment: "end", isSecondary: true, render: (row) => (row.markupPercent === null ? "" : formatPercentage(row.markupPercent)) },
    ];
    const base: DataGridColumn<ProductVariantListItemResponse>[] = [
      { key: "productCode", header: translateMessage("catalogue.field.productCode"), isSortable: true, render: (row) => <span dir="ltr">{row.productCode}</span> },
      { key: "barcode", header: translateMessage("catalogue.field.barcode"), isSortable: true, render: (row) => <span dir="ltr">{row.barcode}</span> },
      { key: "productName", header: translateMessage("catalogue.field.productName"), isSortable: true, render: (row) => row.productName },
      { key: "sizeCode", header: translateMessage("catalogue.field.size"), isSortable: true, render: (row) => row.sizeCode },
      { key: "color", header: translateMessage("catalogue.field.color"), isSortable: true, isSecondary: true, render: (row) => row.colorName ?? "" },
      { key: "unit", header: translateMessage("catalogue.field.unit"), isSortable: true, isSecondary: true, render: (row) => row.unitName ?? "" },
      { key: "stock", header: translateMessage("catalogue.field.stock"), isSortable: true, alignment: "end", render: (row) => formatQuantity(row.stockQuantity) },
      { key: "purchasePrice", header: translateMessage("catalogue.field.purchasePrice"), isSortable: true, alignment: "end", isSecondary: true, render: (row) => (row.purchasePrice === null ? "" : formatWholeRupees(row.purchasePrice, { withSymbol: false })) },
      { key: "averageCost", header: translateMessage("reports.column.averagePrice"), alignment: "end", render: (row) => (row.averageCost == null ? "" : formatWholeRupees(row.averageCost, { withSymbol: false })) },
      { key: "salePrice", header: translateMessage("catalogue.field.salePrice"), isSortable: true, alignment: "end", render: (row) => formatWholeRupees(row.salePrice, { withSymbol: false }) },
      { key: "discountPercent", header: translateMessage("catalogue.field.discountPercent"), alignment: "end", isSecondary: true, render: (row) => (row.discountPercent === null ? "" : formatPercentage(row.discountPercent)) },
      { key: "discountAmount", header: translateMessage("catalogue.field.discountAmount"), alignment: "end", isSecondary: true, render: (row) => formatWholeRupees(row.discountAmount, { withSymbol: false }) },
      { key: "netPrice", header: translateMessage("catalogue.field.netPrice"), alignment: "end", render: (row) => formatWholeRupees(row.netPrice, { withSymbol: false }) },
      ...(canViewMargin ? marginColumns : []),
      { key: "category", header: translateMessage("catalogue.field.category"), isSortable: true, isSecondary: true, render: (row) => row.categoryName },
      { key: "vendor", header: translateMessage("catalogue.field.vendor"), isSortable: true, render: (row) => row.vendorName },
      { key: "brand", header: translateMessage("catalogue.field.brand"), isSortable: true, isSecondary: true, render: (row) => row.brandName ?? "" },
      { key: "priceBand", header: translateMessage("catalogue.field.priceBand"), isSortable: true, isSecondary: true, render: (row) => row.priceBandName ?? "" },
      { key: "status", header: translateMessage("catalogue.field.status"), isSecondary: true, render: (row) => <ProductStatusBadge statusCode={row.status} /> },
    ];
    if (mode !== "view") return base;
    const shown = isCashier ? base.filter((column) => cashierColumnKeys.has(column.key)) : base;
    // A cashier who may not change products gets no empty actions column either.
    if (isCashier && !mayEdit && !mayDelete) return shown;
    shown.push({
      key: "actions",
      header: translateMessage("masterData.column.actions"),
      alignment: "end",
      render: (row) => (
        <div className="flex justify-end">
          <ProductRowActionsMenu onEdit={mayEdit ? () => router.push(ApplicationRoutes.editProduct(row.productId)) : undefined} onDelete={mayDelete ? () => setToDelete(row) : undefined} />
        </div>
      ),
    });
    return shown;
  }, [translateMessage, mode, isCashier, mayEdit, mayDelete, canViewMargin, router]);

  async function confirmDelete() {
    if (!toDelete) return;
    const result = await apiRequest<void>(ApiEndpoints.products.byId(toDelete.productId), { method: "DELETE" });
    if (!result.ok) setErrorMessage(result.problem.message);
    else {
      setErrorMessage(undefined);
      showToast(translateMessage("catalogue.toast.productDeleted"), ToneNames.success);
      setRefreshCounter((counter) => counter + 1);
    }
    setToDelete(null);
  }

  function describeConflicts(conflictCount: number): string {
    return conflictCount > 0 ? ` ${translateMessage("catalogue.result.conflicts", { count: conflictCount })}` : "";
  }

  async function applyNewSalePrice() {
    if (newSalePrice === null) return;
    setIsApplying(true);
    setErrorMessage(undefined);
    const body: SetNewSalePriceRequest = {
      storeId: searchedStoreId ?? null,
      productIds: selectedProductIds,
      priceBandId: searchedPriceBandId ?? null,
      newSalePrice,
      clientTransactionId: createClientTransactionId(),
    };
    const result = await apiRequest<PriceChangeAppliedResponse>(ApiEndpoints.productPrices.newSalePrice, { method: "POST", body, idempotencyKey: body.clientTransactionId });
    setIsApplying(false);
    setIsConfirmingApply(false);
    if (!result.ok) return setErrorMessage(result.problem.message);
    setResultMessage(translateMessage("catalogue.result.pricesChanged", { count: result.data.changedVariantCount }) + describeConflicts(result.data.conflictingVariantCount));
    setSelectedKeys(new Set());
    setRefreshCounter((counter) => counter + 1);
  }

  async function removeDiscounts() {
    if (!searchedStoreId) return;
    setIsApplying(true);
    setErrorMessage(undefined);
    const body: RemoveProductDiscountsRequest = {
      storeId: searchedStoreId,
      productIds: selectedProductIds,
      alsoRestorePreviousSalePrice: alsoRestorePrice,
      clientTransactionId: createClientTransactionId(),
    };
    const result = await apiRequest<ProductDiscountAppliedResponse>(ApiEndpoints.productDiscounts.remove, { method: "POST", body, idempotencyKey: body.clientTransactionId });
    setIsApplying(false);
    setIsConfirmingApply(false);
    if (!result.ok) return setErrorMessage(result.problem.message);
    const data = result.data;
    setResultMessage(
      [
        translateMessage("catalogue.result.discountsRemoved", { count: data.affectedProductCount }),
        alsoRestorePrice ? translateMessage("catalogue.result.pricesRestored", { restored: data.restoredPriceVariantCount, skipped: data.skippedRestoreVariantCount }) : "",
        describeConflicts(data.conflictingVariantCount).trim(),
      ].filter(Boolean).join(" "),
    );
    setSelectedKeys(new Set());
    setRefreshCounter((counter) => counter + 1);
  }

  const gridFilters = {
    storeId: filter.storeId,
    departmentId: filter.departmentId,
    categoryId: filter.categoryId,
    brandId: filter.brandId,
    genderId: filter.genderId,
    seasonId: filter.seasonId,
    colorId: filter.colorId,
    priceBandId: filter.priceBandId,
    onlyActive: onlyActive || undefined,
  };

  const canApplyDiscountsChange = mayApply && selectedProductIds.length > 0 && (mode === "discountRemoval" ? Boolean(searchedStoreId) : newSalePrice !== null);

  const filterFieldsContent = (
    <div className="space-y-4">
      <CatalogueFilterFields isInDialog fields={filterFields} values={filter} onChange={setFilter} lookups={lookups} />
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-2 pb-1.5">
          <Checkbox id="catalogueOnlyActive" checked={onlyActive} onCheckedChange={(next) => setOnlyActive(next === true)} />
          <Label htmlFor="catalogueOnlyActive">{translateMessage("catalogue.filter.onlyActive")}</Label>
        </div>
      </div>
    </div>
  );

  return (
    <div ref={containerReference} className="space-y-6">
      {!isEmbedded && <PageHeader title={translateMessage(settings.titleKey)} subtitle={translateMessage(subtitleKey)} />}

      {settings.hasSelection && (
        <SectionCard title={translateMessage(mode === "discounts" ? "catalogue.productDiscounts.actionTitle" : "catalogue.removeDiscounts.actionTitle")}>
          <div className="flex flex-wrap items-end gap-4">
            {mode === "discounts" ? (
              <div className="w-56">
                <WholeRupeeAmountField
                  label={translateMessage("catalogue.productDiscounts.newSalePrice")}
                  name="catalogueNewSalePrice"
                  value={newSalePrice}
                  onValueChange={setNewSalePrice}
                  hint={translateMessage(searchedStoreId ? "catalogue.productDiscounts.storePriceHint" : "catalogue.productDiscounts.listPriceHint")}
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 pb-1.5">
                <Checkbox id="catalogueAlsoRestorePrice" checked={alsoRestorePrice} onCheckedChange={(next) => setAlsoRestorePrice(next === true)} />
                <Label htmlFor="catalogueAlsoRestorePrice">{translateMessage("catalogue.removeDiscounts.restorePrice")}</Label>
              </div>
            )}
            <span className="pb-2 text-sm text-muted-foreground">{translateMessage("catalogue.selection.productsSelected", { count: selectedProductIds.length })}</span>
            {mayApply && (
              <Button type="button" disabled={!canApplyDiscountsChange || isApplying} onClick={() => setIsConfirmingApply(true)}>
                {translateMessage(mode === "discounts" ? "catalogue.productDiscounts.apply" : "catalogue.removeDiscounts.apply")}
              </Button>
            )}
          </div>
        </SectionCard>
      )}

      <FormResultNotice errorMessage={errorMessage} successMessage={resultMessage} />
      {storeIsMissing ? (
        <div className="flex flex-wrap items-center gap-3">
          <InlineNotice tone={ToneNames.info}>{translateMessage("catalogue.removeDiscounts.chooseStore")}</InlineNotice>
          <div className="ms-auto">
            <FilterDialog onSubmit={() => setSearchedStoreId(filter.storeId)} isSubmitDisabled={!filter.storeId}>
              {filterFieldsContent}
            </FilterDialog>
          </div>
        </div>
      ) : (
        <SectionCard isPadded={false}>
          <ServerPaginatedDataGrid<ProductVariantListItemResponse>
            path={settings.path}
            columns={columns}
            getRowKey={(row) => `${row.productId}|${row.variantId}`}
            caption={translateMessage(settings.titleKey)}
            emptyTitle={translateMessage("catalogue.empty.title")}
            emptyText={translateMessage("catalogue.empty.text")}
            filters={gridFilters}
            filterFields={filterFieldsContent}
            refreshKey={refreshCounter}
            onSearch={() => {
              setSearchedStoreId(filter.storeId);
              setSearchedPriceBandId(filter.priceBandId);
            }}
            isSearchDisabled={settings.needsStore && !filter.storeId}
            isSelectionEnabled={settings.hasSelection && mayApply}
            onSelectedRowKeysChange={setSelectedKeys}
            onRowOpen={mode !== "discounts" && mode !== "discountRemoval" && mayOpenProduct ? (row) => router.push(ApplicationRoutes.editProduct(row.productId)) : undefined}
            searchPlaceholder={translateMessage("catalogue.search.placeholder")}
            offlineCacheName={settings.cacheName}
          />
        </SectionCard>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        onConfirm={confirmDelete}
      />
      <ConfirmDialog
        open={isConfirmingApply}
        onOpenChange={setIsConfirmingApply}
        onConfirm={mode === "discounts" ? applyNewSalePrice : removeDiscounts}
        isPending={isApplying}
        isDestructive={false}
        titleMessageKey={mode === "discounts" ? "catalogue.productDiscounts.confirmTitle" : "catalogue.removeDiscounts.confirmTitle"}
        descriptionMessageKey={
          mode === "discounts"
            ? searchedPriceBandId
              ? "catalogue.productDiscounts.confirmTextInBand"
              : "catalogue.productDiscounts.confirmText"
            : "catalogue.removeDiscounts.confirmText"
        }
        confirmLabelMessageKey="catalogue.action.apply"
      />
    </div>
  );
}
