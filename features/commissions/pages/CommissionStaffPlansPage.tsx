"use client";

import { useMemo, useState } from "react";
import { DataGridTable } from "@/components/data/DataGridTable";
import type { DataGridColumn } from "@/components/data/dataGridTypes";
import { useReportSearch } from "@/components/data/useReportSearch";
import { FormField } from "@/components/forms/FormField";
import { OptionSelect } from "@/components/forms/OptionSelect";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { StoreFilterSelect } from "@/features/payroll/components/StoreFilterSelect";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { describeCommission, describeDateRange } from "../logic/commissionFormatting";
import type { CommissionStaffPlanResponse } from "../types/commissionTypes";

const NO_PLAN = "none";

// Staff by Plan: every staff member, store by store, with the plan they earn by today. A store manager has two lines: as salesman and as manager.
export function CommissionStaffPlansPage() {
  const { translateMessage } = useTranslation();
  const staffPlans = useApiQuery<CommissionStaffPlanResponse[]>(ApiEndpoints.commissions.staffPlans);
  const [storeId, setStoreId] = useState("");
  const [planId, setPlanId] = useState("");

  const planOptions = useMemo(() => {
    const plans = new Map((staffPlans.data ?? []).filter((row) => row.planId !== null).map((row) => [row.planId as string, row.planName ?? ""]));
    return [...[...plans].map(([value, label]) => ({ value, label })), { value: NO_PLAN, label: translateMessage("commissions.staffPlans.noPlan") }];
  }, [staffPlans.data, translateMessage]);

  const filteredRows = useMemo(
    () => (staffPlans.data ?? []).filter((row) => (storeId === "" || row.storeId === storeId) && (planId === "" || (row.planId ?? NO_PLAN) === planId)),
    [staffPlans.data, storeId, planId],
  );
  const { visibleRows, searchBar } = useReportSearch(filteredRows, (row) => [translateMessage(`commissions.appliesTo.${row.roleCode}`)]);

  const columns = useMemo<DataGridColumn<CommissionStaffPlanResponse>[]>(
    () => [
      { key: "storeName", header: translateMessage("commissions.staffPlans.store"), render: (row) => row.storeName },
      { key: "staffName", header: translateMessage("commissions.staffPlans.staff"), render: (row) => <strong>{row.staffName}</strong> },
      { key: "roleCode", header: translateMessage("commissions.staffPlans.role"), render: (row) => translateMessage(`commissions.appliesTo.${row.roleCode}`) },
      { key: "planName", header: translateMessage("commissions.staffPlans.plan"), sortValue: (row) => row.planName ?? "", render: (row) => row.planName ?? <span className="text-muted-foreground">{translateMessage("commissions.staffPlans.noPlan")}</span> },
      { key: "commission", header: translateMessage("commissions.staffPlans.commission"), sortValue: (row) => row.defaultRate ?? row.defaultFixedAmountPerPiece, render: (row) => (row.calculationTypeCode ? describeCommission(translateMessage, row.calculationTypeCode, row.defaultRate, row.defaultFixedAmountPerPiece) : "") },
      { key: "isNamedInPlan", header: translateMessage("commissions.staffPlans.how"), isSecondary: true, render: (row) => (row.planId ? translateMessage(row.isNamedInPlan ? "commissions.staffPlans.named" : "commissions.staffPlans.everybody") : "") },
      { key: "validFrom", header: translateMessage("commissions.staffPlans.dates"), isSecondary: true, render: (row) => (row.validFrom ? <span dir="ltr">{describeDateRange(translateMessage, row.validFrom, row.validTo)}</span> : "") },
      { key: "ruleCount", header: translateMessage("commissions.staffPlans.rules"), alignment: "end", isSecondary: true, render: (row) => (row.planId ? <span dir="ltr">{row.ruleCount}</span> : "") },
    ],
    [translateMessage],
  );

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("commissions.staffPlans.title")} subtitle={translateMessage("commissions.staffPlans.subtitle")} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StoreFilterSelect name="staff-plans-store" label={translateMessage("commissions.staffPlans.store")} allStoresLabel={translateMessage("commissions.staffPlans.allStores")} storeId={storeId} onStoreIdChange={setStoreId} />
        <FormField label={translateMessage("commissions.staffPlans.plan")} name="staff-plans-plan">
          {(controlProps) => <OptionSelect {...controlProps} options={planOptions} value={planId} onValueChange={setPlanId} emptyOptionLabel={translateMessage("commissions.staffPlans.allPlans")} />}
        </FormField>
      </div>
      {searchBar}
      <SectionCard title={translateMessage("commissions.staffPlans.listTitle")} isPadded={false}>
        <DataGridTable
          rows={visibleRows}
          columns={columns}
          getRowKey={(row) => `${row.staffId}-${row.roleCode}`}
          caption={translateMessage("commissions.staffPlans.listTitle")}
          isLoading={staffPlans.status === "loading"}
          errorMessage={staffPlans.status === "error" ? (staffPlans.problem?.message ?? translateMessage("commissions.staffPlans.loadFailed")) : undefined}
          emptyTitle={translateMessage("commissions.staffPlans.empty")}
        />
      </SectionCard>
    </div>
  );
}
