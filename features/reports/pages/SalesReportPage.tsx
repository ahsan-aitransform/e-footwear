"use client";

import { useState } from "react";
import { FormField } from "@/components/forms/FormField";
import { NativeSelect } from "@/components/forms/NativeSelect";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/input";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { PrintedReportHeading } from "@/features/accounting/components/PrintControls";
import { InventoryReportFilterBar } from "@/features/inventory/components/InventoryReportFilterBar";
import { SalesGroupTab } from "../components/SalesGroupTab";
import { SalesInvoiceTab } from "../components/SalesInvoiceTab";
import { SalesSummaryTab } from "../components/SalesSummaryTab";
import type { SalesFilterOptionsResponse, SalesReportQuery } from "../types/businessReportTypes";

const tabs = ["SUMMARY", "INVOICE", "PRODUCT", "VENDOR", "CATEGORY", "GENDER", "SEASON", "SALESMAN"] as const;
type TabCode = (typeof tabs)[number];
const tabMessageKeys = {
  SUMMARY: "reports.sales.tab.summary",
  INVOICE: "reports.sales.tab.invoice",
  PRODUCT: "reports.sales.tab.product",
  VENDOR: "reports.sales.tab.vendor",
  CATEGORY: "reports.sales.tab.category",
  GENDER: "reports.sales.tab.gender",
  SEASON: "reports.sales.tab.season",
  SALESMAN: "reports.sales.tab.salesman",
} as const;

const selectFilters = [
  ["vendorId", "vendors", "reports.sales.tab.vendor"],
  ["categoryId", "categories", "reports.sales.tab.category"],
  ["genderId", "genders", "reports.sales.tab.gender"],
  ["seasonId", "seasons", "reports.sales.tab.season"],
  ["salesmanId", "salesmen", "reports.sales.tab.salesman"],
] as const;

const emptyNarrowing = { product: "", vendorId: "", categoryId: "", genderId: "", seasonId: "", salesmanId: "" };

// The Sales Report: one set of filters over every tab (summary, invoice, product, vendor, category, gender, season, salesman). The filters stay when the tab
// changes; only the open tab loads its figures.
export function SalesReportPage() {
  const { translateMessage } = useTranslation();
  const [tab, setTab] = useState<TabCode>("SUMMARY");
  const [narrowing, setNarrowing] = useState(emptyNarrowing);
  const [query, setQuery] = useState<SalesReportQuery>();
  const options = useApiQuery<SalesFilterOptionsResponse>(ApiEndpoints.businessReports.salesFilterOptions);
  const [storeId, setStoreId] = useState("");
  const storeStaff = useApiQuery<{ id: string }[]>(storeId === "" ? null : ApiEndpoints.staffMembers.lookup, { query: { storeId }, enabled: storeId !== "" });
  // with a store chosen only its own salesmen are offered
  const staffOfStore = storeId === "" ? null : new Set((storeStaff.data ?? []).map((person) => person.id));
  const title = translateMessage("reports.sales.title");
  const change = (name: keyof typeof emptyNarrowing, value: string) => setNarrowing((current) => ({ ...current, [name]: value }));

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={translateMessage("reports.sales.subtitle")} />
      <InventoryReportFilterBar
        onStoreChange={(next) => {
          setStoreId(next);
          change("salesmanId", "");
        }}
        onShow={(filters) => {
          const chosen = Object.fromEntries(Object.entries(narrowing).map(([name, value]) => [name, value.trim() || undefined]));
          setQuery({ ...filters, ...chosen, storeId: filters.storeId || undefined });
        }}
        extraFields={
          <>
            <FormField label={translateMessage("reports.sales.filter.product")} name="sales-report-product">
              {(controlProps) => <Input {...controlProps} value={narrowing.product} onChange={(event) => change("product", event.target.value)} />}
            </FormField>
            {selectFilters.map(([name, list, labelKey]) => (
              <FormField key={name} label={translateMessage(labelKey)} name={`sales-report-${name}`}>
                {(controlProps) => (
                  <NativeSelect {...controlProps} value={narrowing[name]} onChange={(event) => change(name, event.target.value)}>
                    <option value="">{translateMessage("reports.sales.filter.all")}</option>
                    {(options.data?.[list] ?? []).filter((option) => list !== "salesmen" || !staffOfStore || staffOfStore.has(option.id)).map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
            ))}
          </>
        }
      />
      <div role="tablist" aria-label={title} className="flex flex-wrap gap-1 border-b print:hidden">
        {tabs.map((code) => (
          <button
            key={code}
            type="button"
            role="tab"
            aria-selected={tab === code}
            onClick={() => setTab(code)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === code ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {translateMessage(tabMessageKeys[code])}
          </button>
        ))}
      </div>
      {query && (
        <div role="tabpanel" className="space-y-6">
          <PrintedReportHeading title={`${title}: ${translateMessage(tabMessageKeys[tab])}`} />
          {tab === "SUMMARY" ? (
            <SalesSummaryTab query={query} />
          ) : tab === "INVOICE" ? (
            <SalesInvoiceTab query={query} />
          ) : (
            <SalesGroupTab key={tab} query={query} dimension={tab} dimensionName={translateMessage(tabMessageKeys[tab])} />
          )}
        </div>
      )}
    </div>
  );
}
