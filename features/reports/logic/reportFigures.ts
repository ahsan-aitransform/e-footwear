import type { SalesGroupByCode, SalesSummaryRowResponse, StockPositionRowResponse } from "../types/businessReportTypes";

// The figures the business reports work out from their rows. Amounts are whole rupees, so sums stay exact; a margin is a ratio, shown with one decimal.

export function profitOf(netSalesAmount: number, costAmount: number): number {
  return netSalesAmount - costAmount;
}

// Profit as a percentage of the net sales, to one decimal; null when nothing was sold (a margin on nothing means nothing).
export function marginPercentOf(netSalesAmount: number, costAmount: number): number | null {
  if (netSalesAmount <= 0) return null;
  return Math.round((profitOf(netSalesAmount, costAmount) * 1000) / netSalesAmount) / 10;
}

export function averageBillOf(netSalesAmount: number, invoiceCount: number): number {
  return invoiceCount > 0 ? Math.round(netSalesAmount / invoiceCount) : 0;
}

// The average price one piece of a row cost; null when there are no pieces.
export function averagePriceOf(costValueAmount: number, pieces: number): number | null {
  return pieces > 0 ? Math.round(costValueAmount / pieces) : null;
}

export function formatMargin(margin: number | null): string {
  return margin === null ? "" : `${margin}%`;
}

export function sumOf<TRow>(rows: readonly TRow[], pick: (row: TRow) => number): number {
  return rows.reduce((total, row) => total + pick(row), 0);
}

export type ChartPoint = { key: string; label: string; first: number; second?: number };

// Every store's figures of one period added together, oldest period first, for the chart over time.
export function salesPerPeriod(rows: readonly SalesSummaryRowResponse[], labelOf: (periodStart: string) => string): ChartPoint[] {
  const byPeriod = new Map<string, { net: number; cost: number }>();
  for (const row of rows) {
    const current = byPeriod.get(row.periodStart) ?? { net: 0, cost: 0 };
    byPeriod.set(row.periodStart, { net: current.net + row.netSalesAmount, cost: current.cost + row.costAmount });
  }
  return [...byPeriod.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([periodStart, figures]) => ({ key: periodStart, label: labelOf(periodStart), first: figures.net, second: profitOf(figures.net, figures.cost) }));
}

export function salesPerStore(rows: readonly SalesSummaryRowResponse[]): ChartPoint[] {
  const byStore = new Map<string, { name: string; net: number }>();
  for (const row of rows) {
    const current = byStore.get(row.storeId) ?? { name: row.storeName, net: 0 };
    byStore.set(row.storeId, { name: current.name, net: current.net + row.netSalesAmount });
  }
  return [...byStore.entries()].map(([storeId, figures]) => ({ key: storeId, label: figures.name, first: figures.net })).sort((left, right) => right.first - left.first);
}

// The stock of each group added over its stores: the pieces and the two values.
export function stockPerGroup(rows: readonly StockPositionRowResponse[]): { key: string; label: string; pieceCount: number; costValue: number; saleValue: number }[] {
  const byGroup = new Map<string, { label: string; pieceCount: number; costValue: number; saleValue: number }>();
  for (const row of rows) {
    const current = byGroup.get(row.groupKey) ?? { label: row.groupName, pieceCount: 0, costValue: 0, saleValue: 0 };
    byGroup.set(row.groupKey, {
      label: current.label,
      pieceCount: current.pieceCount + row.pieceCount,
      costValue: current.costValue + row.costValueAmount,
      saleValue: current.saleValue + row.saleValueAmount,
    });
  }
  return [...byGroup.entries()].map(([key, figures]) => ({ key, ...figures })).sort((left, right) => right.saleValue - left.saleValue);
}

export type StockSizeRow = {
  key: string;
  productName: string;
  colorName: string;
  sizeCode: string;
  barcode: string;
  piecesByStore: Record<string, number>;
  pieceCount: number;
  costValueAmount: number;
  saleValueAmount: number;
};

// One line per product, colour and size, with the pieces of every store beside each other. The order of the server's rows is kept.
export function stockSizeTable(rows: readonly StockPositionRowResponse[]): { stores: { id: string; name: string }[]; lines: StockSizeRow[] } {
  const stores = new Map<string, string>();
  const lines = new Map<string, StockSizeRow>();
  for (const row of rows) {
    stores.set(row.storeId, row.storeName);
    const line = lines.get(row.groupKey) ?? {
      key: row.groupKey,
      productName: row.groupName,
      colorName: row.colorName ?? "",
      sizeCode: row.sizeCode ?? "",
      barcode: row.barcode ?? "",
      piecesByStore: {},
      pieceCount: 0,
      costValueAmount: 0,
      saleValueAmount: 0,
    };
    line.piecesByStore[row.storeId] = (line.piecesByStore[row.storeId] ?? 0) + row.pieceCount;
    line.pieceCount += row.pieceCount;
    line.costValueAmount += row.costValueAmount;
    line.saleValueAmount += row.saleValueAmount;
    lines.set(row.groupKey, line);
  }
  return { stores: [...stores].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)), lines: [...lines.values()] };
}

export function stockPerStore(rows: readonly StockPositionRowResponse[]): ChartPoint[] {
  const byStore = new Map<string, { name: string; saleValue: number; costValue: number }>();
  for (const row of rows) {
    const current = byStore.get(row.storeId) ?? { name: row.storeName, saleValue: 0, costValue: 0 };
    byStore.set(row.storeId, { name: current.name, saleValue: current.saleValue + row.saleValueAmount, costValue: current.costValue + row.costValueAmount });
  }
  return [...byStore.entries()].map(([storeId, figures]) => ({ key: storeId, label: figures.name, first: figures.saleValue, second: figures.costValue })).sort((left, right) => right.first - left.first);
}

// "2026-11-05" as a short label of its period: the day and month, or the month and year; a week says when it starts.
export function periodLabelOf(periodStart: string, groupBy: SalesGroupByCode, languageCode: string, weekOf: (date: string) => string): string {
  const [year, month, day] = periodStart.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (groupBy === "MONTH") return new Intl.DateTimeFormat(languageCode, { month: "short", year: "numeric" }).format(date);
  const dayAndMonth = new Intl.DateTimeFormat(languageCode, { day: "numeric", month: "short" }).format(date);
  return groupBy === "WEEK" ? weekOf(dayAndMonth) : dayAndMonth;
}

// One point per key: the rows with the same key are added together (the value, and a second value when asked for). The points keep the order the keys first appear in.
export function totalsByKey<TRow>(
  rows: readonly TRow[],
  keyOf: (row: TRow) => string,
  labelOf: (row: TRow) => string,
  firstOf: (row: TRow) => number,
  secondOf?: (row: TRow) => number,
): ChartPoint[] {
  const byKey = new Map<string, ChartPoint>();
  for (const row of rows) {
    const key = keyOf(row);
    const current = byKey.get(key) ?? { key, label: labelOf(row), first: 0, ...(secondOf ? { second: 0 } : {}) };
    byKey.set(key, { ...current, first: current.first + firstOf(row), ...(secondOf ? { second: (current.second ?? 0) + secondOf(row) } : {}) });
  }
  return [...byKey.values()];
}

// The largest points first, at most `count` of them, leaving out those with nothing (a bar of zero says nothing).
export function largestPoints(points: readonly ChartPoint[], count: number): ChartPoint[] {
  return points.filter((point) => point.first > 0).sort((left, right) => right.first - left.first).slice(0, count);
}

// How many articles lack each size, sizes in their natural order ("39" before "40").
export function missingPerSize(rows: readonly { missingSizes: string }[]): ChartPoint[] {
  const sizes = rows.flatMap((row) => row.missingSizes.split(", ").filter(Boolean));
  return totalsByKey(sizes, (size) => size, (size) => size, () => 1).sort((left, right) => left.key.localeCompare(right.key, undefined, { numeric: true }));
}
