"use client";

import { Plus, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api/apiRequest";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { requireAnyPermission } from "@/lib/permissions/permissionChecks";
import { showToast } from "@/lib/toast/toastStore";
import { PromotionPhaseBadge } from "../components/PromotionPhaseBadge";
import { PromotionRuleDialog } from "../components/PromotionRuleDialog";
import { formatPromotionMoment } from "../logic/promotionDateTime";
import { PromotionKindCodes, type PromotionKindCode, type PromotionRuleResponse } from "../types/promotionTypes";

type KindConfiguration = {
  kindCode: PromotionKindCode;
  listEndpoint: string;
  endpointOfRule: (ruleId: string) => string;
  offlineCacheName: string;
  permissions: { add: string; edit: string; delete: string };
};

const specialOfferPermissions = PermissionCodes.SETTINGS.SPECIAL_OFFERS;
const saleOnStoresPermissions = PermissionCodes.SETTINGS.SALE_ON_STORES;
const saleOnCategoriesPermissions = PermissionCodes.SETTINGS.SALE_ON_CATEGORIES;

const kindConfigurations: Record<PromotionKindCode, KindConfiguration> = {
  [PromotionKindCodes.specialOffer]: {
    kindCode: PromotionKindCodes.specialOffer,
    listEndpoint: ApiEndpoints.promotions.specialOffers,
    endpointOfRule: ApiEndpoints.promotions.specialOfferById,
    offlineCacheName: "promotion-special-offers",
    permissions: { add: specialOfferPermissions.ADD, edit: specialOfferPermissions.EDIT, delete: specialOfferPermissions.DELETE },
  },
  [PromotionKindCodes.saleOnStores]: {
    kindCode: PromotionKindCodes.saleOnStores,
    listEndpoint: ApiEndpoints.promotions.salesOnStores,
    endpointOfRule: ApiEndpoints.promotions.saleOnStoresById,
    offlineCacheName: "promotion-sales-on-stores",
    permissions: { add: saleOnStoresPermissions.ADD, edit: saleOnStoresPermissions.EDIT, delete: saleOnStoresPermissions.DELETE },
  },
  [PromotionKindCodes.saleOnCategories]: {
    kindCode: PromotionKindCodes.saleOnCategories,
    listEndpoint: ApiEndpoints.promotions.salesOnCategories,
    endpointOfRule: ApiEndpoints.promotions.saleOnCategoriesById,
    offlineCacheName: "promotion-sales-on-categories",
    permissions: { add: saleOnCategoriesPermissions.ADD, edit: saleOnCategoriesPermissions.EDIT, delete: saleOnCategoriesPermissions.DELETE },
  },
};

const specialOfferTexts = {
  titleKey: "promotions.specialOffers.title",
  subtitleKey: "promotions.specialOffers.subtitle",
  newKey: "promotions.specialOffers.new",
  listTitleKey: "promotions.specialOffers.listTitle",
  emptyKey: "promotions.specialOffers.empty",
  emptyTextKey: "promotions.specialOffers.emptyText",
} as const;

const combinedTexts = {
  titleKey: "promotions.sales.title",
  subtitleKey: "promotions.sales.subtitle",
  newKey: "promotions.saleOnStores.new",
  listTitleKey: "promotions.sales.listTitle",
  emptyKey: "promotions.sales.empty",
  emptyTextKey: "promotions.sales.emptyText",
} as const;

type DialogState = { kind: "none" } | { kind: "create"; kindCode: PromotionKindCode } | { kind: "edit"; kindCode: PromotionKindCode; ruleId: string };

// a row remembers which kind of promotion it is: the combined screen lists two kinds together
type RuleRow = PromotionRuleResponse & { listedAs: PromotionKindCode };

// The list screen of special offers, or of the sales on stores and on categories together (docx 2.13, 2.15, 2.16): the promotions with their dates, status and
// scope, New, Edit and Delete. Editing loads the full rule (stores and categories). "Apply schedule now" runs the pricing engine, because a promotion that starts or
// ends at a given minute changes the prices only when the engine runs. Pass one kind, or the two sale kinds for the combined screen.
export function PromotionRulesPage({ kindCode }: { kindCode: PromotionKindCode | "SALES" }) {
  const { translateMessage, languageCode } = useTranslation();
  const { satisfiesRequirement } = usePermissions();
  const may = (permission: string) => satisfiesRequirement(requireAnyPermission(permission));
  const isCombined = kindCode === "SALES";
  const isOffer = kindCode === PromotionKindCodes.specialOffer;
  // only the kinds the person may see are asked for (the server refuses the others)
  const showsStoreSales = isCombined && may(PermissionCodes.SETTINGS.SALE_ON_STORES.VIEW);
  const showsCategorySales = isCombined && may(PermissionCodes.SETTINGS.SALE_ON_CATEGORIES.VIEW);
  const firstKind: PromotionKindCode = !isCombined ? kindCode : showsStoreSales ? PromotionKindCodes.saleOnStores : PromotionKindCodes.saleOnCategories;
  const secondKind = showsStoreSales && showsCategorySales ? PromotionKindCodes.saleOnCategories : null;
  const texts = isCombined ? combinedTexts : specialOfferTexts;

  const firstRules = useApiQuery<PromotionRuleResponse[]>(kindConfigurations[firstKind].listEndpoint, { offlineCacheName: kindConfigurations[firstKind].offlineCacheName });
  const secondRules = useApiQuery<PromotionRuleResponse[]>(secondKind ? kindConfigurations[secondKind].listEndpoint : null, {
    enabled: secondKind !== null,
    offlineCacheName: kindConfigurations[PromotionKindCodes.saleOnCategories].offlineCacheName,
  });
  const rows = useMemo<RuleRow[]>(() => {
    const first = (firstRules.data ?? []).map((rule) => ({ ...rule, listedAs: firstKind }));
    if (!secondKind) return first;
    return [...first, ...(secondRules.data ?? []).map((rule) => ({ ...rule, listedAs: secondKind }))].sort((left, right) => right.startsAt.localeCompare(left.startsAt));
  }, [firstRules.data, secondRules.data, firstKind, secondKind]);
  const failed = firstRules.status === "error" ? firstRules : secondKind && secondRules.status === "error" ? secondRules : null;
  const creatableKinds = (secondKind ? [firstKind, secondKind] : [firstKind]).filter((code) => may(kindConfigurations[code].permissions.add));

  function refetchRules() {
    firstRules.refetch();
    if (secondKind) secondRules.refetch();
  }

  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const [ruleToDelete, setRuleToDelete] = useState<RuleRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const detailRuleId = dialog.kind === "edit" ? dialog.ruleId : "";
  const detail = useApiQuery<PromotionRuleResponse>(dialog.kind === "edit" ? kindConfigurations[dialog.kindCode].endpointOfRule(dialog.ruleId) : null, { enabled: detailRuleId !== "" });

  const columns = useMemo<DataGridColumn<RuleRow>[]>(() => {
    const list: DataGridColumn<RuleRow>[] = [
      { key: "name", header: translateMessage("promotions.rules.column.name"), render: (rule) => <strong>{rule.name}</strong> },
    ];
    if (isCombined) {
      list.push({
        key: "appliesTo",
        header: translateMessage("promotions.rules.column.appliesTo"),
        render: (rule) =>
          rule.listedAs === PromotionKindCodes.saleOnStores
            ? translateMessage("promotions.rules.appliesTo.everything")
            : translateMessage("promotions.rules.appliesTo.categories", { count: rule.categoryCount }),
      });
    }
    if (isOffer) list.push({ key: "lineCount", header: translateMessage("promotions.rules.column.products"), alignment: "end", render: (rule) => <span dir="ltr">{rule.lineCount}</span> });
    else list.push({ key: "discountPercent", header: translateMessage("promotions.rules.column.percent"), alignment: "end", sortValue: (rule) => rule.discountPercent, render: (rule) => <span dir="ltr">{translateMessage("promotions.rules.percentValue", { percent: rule.discountPercent ?? 0 })}</span> });
    list.push({
      key: "storeCount",
      header: translateMessage("promotions.rules.column.stores"),
      isSecondary: true,
      render: (rule) => (rule.storeCount === 0 ? translateMessage("promotions.common.everyStore") : translateMessage("promotions.common.storesCount", { count: rule.storeCount })),
    });
    list.push(
      { key: "startsAt", header: translateMessage("promotions.rules.column.starts"), isSecondary: true, render: (rule) => <span dir="ltr">{formatPromotionMoment(rule.startsAt, languageCode)}</span> },
      {
        key: "endsAt",
        header: translateMessage("promotions.rules.column.ends"),
        isSecondary: true,
        sortValue: (rule) => rule.endsAt ?? "",
        render: (rule) => (rule.endsAt ? <span dir="ltr">{formatPromotionMoment(rule.endsAt, languageCode)}</span> : translateMessage("promotions.common.noEnd")),
      },
      { key: "phaseCode", header: translateMessage("promotions.rules.column.phase"), render: (rule) => <PromotionPhaseBadge phaseCode={rule.phaseCode} /> },
      {
        key: "actions",
        header: translateMessage("promotions.rules.column.actions"),
        alignment: "end",
        render: (rule) => (
          <div className="flex flex-wrap justify-end gap-2">
            <PermissionGate requirement={requireAnyPermission(kindConfigurations[rule.listedAs].permissions.edit)}>
              <Button type="button" size="sm" variant="outline" onClick={() => setDialog({ kind: "edit", kindCode: rule.listedAs, ruleId: rule.id })}>
                {translateMessage("promotions.rules.action.edit")}
              </Button>
            </PermissionGate>
            <PermissionGate requirement={requireAnyPermission(kindConfigurations[rule.listedAs].permissions.delete)}>
              <Button type="button" size="sm" variant="destructive" onClick={() => setRuleToDelete(rule)}>
                {translateMessage("promotions.rules.action.delete")}
              </Button>
            </PermissionGate>
          </div>
        ),
      },
    );
    return list;
  }, [translateMessage, languageCode, isOffer, isCombined]);

  async function handleDelete() {
    if (!ruleToDelete) return;
    setIsDeleting(true);
    const result = await apiRequest<void>(kindConfigurations[ruleToDelete.listedAs].endpointOfRule(ruleToDelete.id), { method: "DELETE" });
    setIsDeleting(false);
    setRuleToDelete(null);
    if (!result.ok) return showToast(result.problem.message, ToneNames.danger);
    showToast(translateMessage("promotions.ruleForm.toast.deleted"), ToneNames.success);
    refetchRules();
  }

  async function handleRefreshPrices() {
    setIsRefreshing(true);
    const result = await apiRequest<void>(ApiEndpoints.promotions.refreshPrices, { method: "POST" });
    setIsRefreshing(false);
    if (!result.ok) return showToast(result.problem.message, ToneNames.danger);
    showToast(translateMessage("promotions.common.refreshed"), ToneNames.success);
    refetchRules();
  }

  function closeDialog() {
    setDialog({ kind: "none" });
  }

  function handleSaved() {
    closeDialog();
    refetchRules();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={translateMessage(texts.titleKey)}
        subtitle={translateMessage(texts.subtitleKey)}
        actions={
          <div className="flex flex-wrap gap-2">
            <PermissionGate requirement={requireAnyPermission(PermissionCodes.RESTRICTED_OPERATIONS.PROMOTIONS.PROMO_MANAGE)}>
              <Button type="button" variant="outline" disabled={isRefreshing} title={translateMessage("promotions.common.refreshHint")} onClick={() => void handleRefreshPrices()}>
                <RefreshCw />
                {translateMessage("promotions.common.refresh")}
              </Button>
            </PermissionGate>
            {creatableKinds.length > 0 && (
              <Button type="button" onClick={() => setDialog({ kind: "create", kindCode: creatableKinds[0] })}>
                <Plus />
                {translateMessage(texts.newKey)}
              </Button>
            )}
          </div>
        }
      />
      <SectionCard title={translateMessage(texts.listTitleKey)} isPadded={false}>
        <DataGridTable
          rows={rows}
          columns={columns}
          getRowKey={(rule) => rule.id}
          caption={translateMessage(texts.listTitleKey)}
          isLoading={firstRules.status === "loading" || (secondKind !== null && secondRules.status === "loading")}
          errorMessage={failed ? (failed.problem?.message ?? translateMessage("promotions.rules.loadFailed")) : undefined}
          emptyTitle={translateMessage(texts.emptyKey)}
          emptyText={translateMessage(texts.emptyTextKey)}
        />
      </SectionCard>

      {dialog.kind === "create" && (
        <PromotionRuleDialog
          kindCode={dialog.kindCode}
          endpoint={kindConfigurations[dialog.kindCode].listEndpoint}
          endpointOfRule={kindConfigurations[dialog.kindCode].endpointOfRule}
          rule={null}
          kindChoices={creatableKinds}
          onKindChange={(next) => setDialog({ kind: "create", kindCode: next })}
          onClose={closeDialog}
          onSaved={handleSaved}
        />
      )}
      {dialog.kind === "edit" && detail.status === "loading" && <LoadingIndicator />}
      {dialog.kind === "edit" && detail.data && (
        <PromotionRuleDialog
          kindCode={dialog.kindCode}
          endpoint={kindConfigurations[dialog.kindCode].listEndpoint}
          endpointOfRule={kindConfigurations[dialog.kindCode].endpointOfRule}
          rule={detail.data}
          onClose={closeDialog}
          onSaved={handleSaved}
        />
      )}
      <ConfirmDialog
        open={ruleToDelete !== null}
        onOpenChange={(open) => { if (!open) setRuleToDelete(null); }}
        onConfirm={() => void handleDelete()}
        isPending={isDeleting}
        titleMessageKey="promotions.rules.delete.title"
        descriptionMessageKey="promotions.rules.delete.text"
        confirmLabelMessageKey="promotions.rules.delete.confirm"
      />
    </div>
  );
}
