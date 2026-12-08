"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { FormResultNotice } from "@/components/feedback/InlineNotice";
import { DateTimeField, isValidDateTime } from "@/components/forms/DateTimeField";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { ReportStoreSelect } from "@/features/accounting/components/ReportStoreSelect";
import { useAccessibleStores } from "@/features/accounting/hooks/useAccessibleStores";
import { endOfTodayAsDateTime, isIsoDateRangeOrdered, splitDateTime, todayAsIsoDate } from "@/features/accounting/logic/reportDates";
import { ChartCard, RankedBars, StatTile, StatTiles, type ChartSeries } from "@/features/reports/components/ReportCharts";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { useCurrentSession } from "@/lib/session/useSessionState";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import type { DashboardResponse } from "../types";

const money = (amount: number) => formatWholeRupees(amount);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <StatTiles>{children}</StatTiles>
    </section>
  );
}

// The Dashboard: the chosen dates and times at a glance, today to begin with. The server sends only the parts the person's role shows, so this page draws whatever it is given.
export function DashboardPage() {
  const { translateMessage } = useTranslation();
  const { stores, mayChooseAllStores, isLoading: areStoresLoading } = useAccessibleStores();
  const session = useCurrentSession();
  const [from, setFrom] = useState(() => `${todayAsIsoDate()}T00:00`);
  const [to, setTo] = useState(endOfTodayAsDateTime);
  const [chosenStoreId, setStoreId] = useState("");
  // What the figures on screen were asked for. Typing a date changes nothing until Show is pressed.
  const [shown, setShown] = useState({ from, to, storeId: "" });
  const [errorMessage, setErrorMessage] = useState<string>();

  // Someone limited to a few stores has no "All stores" choice, so the first of theirs is shown. With one store, or access to all, no store is sent:
  // the server already limits the figures to what the person may see, and the page need not wait for the store list.
  const mustPickStore = !mayChooseAllStores && (session?.accessibleStoreIds.length ?? 0) > 1;
  const storeId = shown.storeId || (mustPickStore ? (stores[0]?.id ?? "") : "");
  const first = splitDateTime(shown.from);
  const last = splitDateTime(shown.to);
  const report = useApiQuery<DashboardResponse>(ApiEndpoints.dashboard, {
    query: { fromDate: first.date, fromTime: first.time, toDate: last.date, toTime: last.time, storeId: storeId || undefined },
    enabled: !(mustPickStore && areStoresLoading),
  });

  function handleShow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidDateTime(from) || !isValidDateTime(to)) return setErrorMessage(translateMessage("fields.invalidDate"));
    if (!isIsoDateRangeOrdered(from, to)) return setErrorMessage(translateMessage("inventory.report.dateOrder"));
    setErrorMessage(undefined);
    setShown({ from, to, storeId: chosenStoreId });
    // pressing Show again with nothing changed still brings fresh figures
    report.refetch();
  }
  const data = report.data;
  const series: ChartSeries = { key: "first", name: translateMessage("dashboards.tile.netSales"), colorVariable: "--viz-1" };

  return (
    <div className="space-y-6">
      <PageHeader title={translateMessage("navigation.item.companyDashboard")} subtitle={translateMessage("dashboards.subtitle")} />
      <form onSubmit={handleShow} noValidate className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateTimeField label={translateMessage("inventory.common.fromDate")} name="dashboard-from" value={from} onValueChange={setFrom} />
        <DateTimeField label={translateMessage("inventory.common.toDate")} name="dashboard-to" value={to} onValueChange={setTo} />
        {(mayChooseAllStores || stores.length > 1) && <ReportStoreSelect name="dashboard-store" storeId={chosenStoreId || storeId} onStoreIdChange={setStoreId} />}
        <Button type="submit" className="justify-self-start">
          {translateMessage("inventory.report.show")}
        </Button>
      </form>

      <FormResultNotice errorMessage={errorMessage} />

      {report.status === "loading" && <LoadingIndicator />}
      {report.status === "error" && <FormResultNotice errorMessage={report.problem?.message} />}
      {data && (
        <>
          {data.ownSales && (
            <Section title={translateMessage("dashboards.section.mySales")}>
              <StatTile label={translateMessage("dashboards.tile.myBills")} value={formatQuantity(data.ownSales.billCount)} />
              <StatTile label={translateMessage("dashboards.tile.piecesSold")} value={formatQuantity(data.ownSales.pieceCount)} />
              <StatTile label={translateMessage("dashboards.tile.myCommission")} value={data.ownSales.commissionAmount === null ? "-" : money(data.ownSales.commissionAmount)} />
            </Section>
          )}

          {data.ownSales && data.ownSales.commissionAmount === null && <p className="text-sm text-muted-foreground">{translateMessage("dashboards.noStaffLink")}</p>}

          {data.sales && (
            <Section title={translateMessage("dashboards.section.sales")}>
              <StatTile label={translateMessage("dashboards.tile.netSales")} value={money(data.sales.netSalesAmount)} />
              {data.sales.costAmount !== null && <StatTile label={translateMessage("dashboards.tile.profit")} value={money(data.sales.netSalesAmount - data.sales.costAmount)} />}
              <StatTile label={translateMessage("dashboards.tile.bills")} value={formatQuantity(data.sales.billCount)} />
              <StatTile label={translateMessage("dashboards.tile.returns")} value={money(data.sales.returnAmount)} />
              <StatTile label={translateMessage("dashboards.tile.discount")} value={money(data.sales.discountAmount)} />
            </Section>
          )}

          {(data.cash || data.unpaidSalary) && (
            <Section title={translateMessage("dashboards.section.money")}>
              {data.cash && (
                <>
                  <StatTile label={translateMessage("dashboards.tile.cash")} value={money(data.cash.cashAmount)} />
                  <StatTile label={translateMessage("dashboards.tile.bank")} value={money(data.cash.bankAmount)} />
                </>
              )}
              {data.unpaidSalary && (
                <>
                  <StatTile label={translateMessage("dashboards.tile.unpaidSalary")} value={money(data.unpaidSalary.amount)} />
                  <StatTile label={translateMessage("dashboards.tile.unpaidStaff")} value={formatQuantity(data.unpaidSalary.staffCount)} />
                </>
              )}
            </Section>
          )}

          {(data.stock || data.cutSizeArticleCount !== null) && (
            <Section title={translateMessage("dashboards.section.stock")}>
              {data.stock && (
                <>
                  <StatTile label={translateMessage("dashboards.tile.pieces")} value={formatQuantity(data.stock.pieceCount)} />
                  <StatTile label={translateMessage("dashboards.tile.saleValue")} value={money(data.stock.saleValueAmount)} />
                  {data.stock.costValueAmount !== null && <StatTile label={translateMessage("dashboards.tile.costValue")} value={money(data.stock.costValueAmount)} />}
                </>
              )}
              {data.cutSizeArticleCount !== null && <StatTile label={translateMessage("dashboards.tile.cutSizes")} value={formatQuantity(data.cutSizeArticleCount)} />}
            </Section>
          )}

          {data.approvals && (
            <Section title={translateMessage("dashboards.section.approvals")}>
              <StatTile label={translateMessage("dashboards.tile.stockAudits")} value={formatQuantity(data.approvals.stockAuditCount)} />
              <StatTile label={translateMessage("dashboards.tile.claims")} value={formatQuantity(data.approvals.claimCount)} />
            </Section>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {data.storeSales && data.storeSales.length > 1 && (
              <ChartCard title={translateMessage("dashboards.chart.byStore")}>
                <RankedBars points={data.storeSales.map((store) => ({ key: store.storeId, label: store.storeName, first: store.netSalesAmount }))} series={series} title={translateMessage("dashboards.chart.byStore")} formatValue={money} />
              </ChartCard>
            )}
            {data.topProducts && data.topProducts.length > 0 && (
              <ChartCard title={translateMessage("dashboards.chart.topProducts")}>
                <RankedBars points={data.topProducts.map((product) => ({ key: product.key, label: product.name, first: product.netQuantity }))} series={{ ...series, name: translateMessage("dashboards.chart.piecesSold") }} title={translateMessage("dashboards.chart.topProducts")} formatValue={formatQuantity} />
              </ChartCard>
            )}
          </div>
        </>
      )}
    </div>
  );
}
