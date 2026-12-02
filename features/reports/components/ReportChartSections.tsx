"use client";

import { useMemo } from "react";
import { claimReasonMessageKey, kindMessageKey } from "@/features/inventory/logic/inventoryStatusPresentation";
import type { ProductClaimResponse, StockAdjustmentReportResponse, StockTransferReportResponse } from "@/features/inventory/types/inventoryTypes";
import { formatSalaryMonth, salaryMonthFromIsoDate } from "@/features/payroll/logic/salaryMonth";
import type { StaffSalaryReportRowResponse } from "@/features/payroll/types/payrollTypes";
import type { CommissionEntryResponse, CommissionSummaryRowResponse } from "@/features/commissions/types/commissionTypes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import { formatWholeRupees } from "@/lib/money/wholeRupeeAmount";
import { largestPoints, totalsByKey } from "../logic/reportFigures";
import { ChartCard, ColumnChart, RankedBars, type ChartSeries } from "./ReportCharts";

// The charts above the tables of the stock, claim, salary and commission reports. Each is worked out from the rows the report already holds, so a chart and its
// table always agree; the charts leave out what is zero, and a report with no rows draws none.

const TOP_COUNT = 10;
const money = (amount: number) => formatWholeRupees(amount);
const pieces = (quantity: number) => formatQuantity(quantity);
const firstSeries = (name: string): ChartSeries => ({ key: "first", name, colorVariable: "--viz-1" });
const secondSeries = (name: string): ChartSeries => ({ key: "second", name, colorVariable: "--viz-2" });

export function AdjustmentCharts({ rows }: { rows: StockAdjustmentReportResponse["rows"] }) {
  const { translateMessage } = useTranslation();
  const byKind = useMemo(
    () => totalsByKey(rows, (row) => row.kindCode, (row) => translateMessage(kindMessageKey(row.kindCode)), (row) => row.addedQuantity, (row) => row.removedQuantity),
    [rows, translateMessage],
  );
  const topRemoved = useMemo(
    () => largestPoints(totalsByKey(rows, (row) => row.barcode, (row) => `${row.productName} (${row.sizeCode})`, (row) => row.removedQuantity), TOP_COUNT),
    [rows],
  );
  if (rows.length === 0) return null;
  const byKindTitle = translateMessage("reports.adjustment.chart.byKind");
  const topTitle = translateMessage("reports.adjustment.chart.topRemoved");
  return (
    <>
      <ChartCard title={byKindTitle}>
        <ColumnChart points={byKind} series={[firstSeries(translateMessage("reports.series.added")), secondSeries(translateMessage("reports.series.removed"))]} title={byKindTitle} formatValue={pieces} />
      </ChartCard>
      {topRemoved.length > 0 && (
        <ChartCard title={topTitle}>
          <RankedBars points={topRemoved} series={firstSeries(translateMessage("reports.series.removed"))} title={topTitle} formatValue={pieces} />
        </ChartCard>
      )}
    </>
  );
}

export function TransferCharts({ rows }: { rows: StockTransferReportResponse["rows"] }) {
  const { translateMessage } = useTranslation();
  const byRoute = useMemo(
    () => totalsByKey(rows, (row) => `${row.fromStoreName}>${row.toStoreName}`, (row) => `${row.fromStoreName} → ${row.toStoreName}`, (row) => row.quantityShipped, (row) => row.quantityReceived),
    [rows],
  );
  const topMissing = useMemo(
    () => largestPoints(totalsByKey(rows, (row) => row.barcode, (row) => `${row.productName} (${row.sizeCode})`, (row) => row.quantityMissing), TOP_COUNT),
    [rows],
  );
  if (rows.length === 0) return null;
  const routeTitle = translateMessage("reports.transfer.chart.byRoute");
  const missingTitle = translateMessage("reports.transfer.chart.topMissing");
  return (
    <>
      <ChartCard title={routeTitle}>
        <ColumnChart points={byRoute} series={[firstSeries(translateMessage("reports.series.sent")), secondSeries(translateMessage("reports.series.received"))]} title={routeTitle} formatValue={pieces} />
      </ChartCard>
      {topMissing.length > 0 && (
        <ChartCard title={missingTitle}>
          <RankedBars points={topMissing} series={firstSeries(translateMessage("reports.series.missing"))} title={missingTitle} formatValue={pieces} />
        </ChartCard>
      )}
    </>
  );
}

export function ClaimCharts({ rows }: { rows: ProductClaimResponse[] }) {
  const { translateMessage } = useTranslation();
  const valueOf = (claim: ProductClaimResponse) => claim.quantity * claim.purchasePriceAmount;
  const byReason = useMemo(
    () => largestPoints(totalsByKey(rows, (claim) => claim.reasonCode, (claim) => translateMessage(claimReasonMessageKey(claim.reasonCode)), valueOf), TOP_COUNT),
    [rows, translateMessage],
  );
  const topProducts = useMemo(
    () => largestPoints(totalsByKey(rows, (claim) => claim.barcode, (claim) => `${claim.productName} (${claim.sizeCode})`, valueOf), TOP_COUNT),
    [rows],
  );
  if (rows.length === 0) return null;
  const reasonTitle = translateMessage("reports.claim.chart.byReason");
  const productTitle = translateMessage("reports.claim.chart.topProducts");
  const series = firstSeries(translateMessage("reports.series.claimValue"));
  return (
    <>
      {byReason.length > 0 && (
        <ChartCard title={reasonTitle}>
          <RankedBars points={byReason} series={series} title={reasonTitle} formatValue={money} />
        </ChartCard>
      )}
      {topProducts.length > 0 && (
        <ChartCard title={productTitle}>
          <RankedBars points={topProducts} series={series} title={productTitle} formatValue={money} />
        </ChartCard>
      )}
    </>
  );
}

export function SalaryCharts({ rows }: { rows: StaffSalaryReportRowResponse[] }) {
  const { translateMessage } = useTranslation();
  const byMonth = useMemo(() => {
    const points = totalsByKey(
      rows,
      (row) => row.periodMonth,
      (row) => {
        const month = salaryMonthFromIsoDate(row.periodMonth);
        return month ? formatSalaryMonth(month, translateMessage) : row.periodMonth;
      },
      (row) => row.netPay,
      (row) => row.paidAmount,
    );
    return points.sort((left, right) => left.key.localeCompare(right.key));
  }, [rows, translateMessage]);
  const topStaff = useMemo(() => largestPoints(totalsByKey(rows, (row) => row.staffId, (row) => row.employeeName, (row) => row.netPay), TOP_COUNT), [rows]);
  if (rows.length === 0) return null;
  const monthTitle = translateMessage("reports.salary.chart.byMonth");
  const staffTitle = translateMessage("reports.salary.chart.topStaff");
  return (
    <>
      <ChartCard title={monthTitle}>
        <ColumnChart points={byMonth} series={[firstSeries(translateMessage("reports.series.netPay")), secondSeries(translateMessage("reports.series.paid"))]} title={monthTitle} formatValue={money} />
      </ChartCard>
      {topStaff.length > 1 && (
        <ChartCard title={staffTitle}>
          <RankedBars points={topStaff} series={firstSeries(translateMessage("reports.series.netPay"))} title={staffTitle} formatValue={money} />
        </ChartCard>
      )}
    </>
  );
}

export function CommissionSummaryCharts({ rows }: { rows: CommissionSummaryRowResponse[] }) {
  const { translateMessage } = useTranslation();
  const byPerson = useMemo(() => largestPoints(totalsByKey(rows, (row) => row.staffId, (row) => row.staffName, (row) => row.netAmount), TOP_COUNT), [rows]);
  if (byPerson.length === 0) return null;
  const title = translateMessage("reports.commission.chart.byPerson");
  return (
    <ChartCard title={title}>
      <RankedBars points={byPerson} series={firstSeries(translateMessage("reports.series.commission"))} title={title} formatValue={money} />
    </ChartCard>
  );
}

export function CommissionDetailCharts({ rows }: { rows: CommissionEntryResponse[] }) {
  const { translateMessage } = useTranslation();
  const byDay = useMemo(() => totalsByKey(rows, (entry) => entry.saleDate, (entry) => entry.saleDate.slice(5), (entry) => entry.commissionAmount).sort((left, right) => left.key.localeCompare(right.key)), [rows]);
  if (rows.length === 0) return null;
  const title = translateMessage("reports.commission.chart.byDay");
  return (
    <ChartCard title={title}>
      <ColumnChart points={byDay} series={[firstSeries(translateMessage("reports.series.commission"))]} title={title} formatValue={money} />
    </ChartCard>
  );
}
