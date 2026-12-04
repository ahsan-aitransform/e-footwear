import { describe, expect, it } from "vitest";
import type { SalesSummaryRowResponse, StockPositionRowResponse } from "../types/businessReportTypes";
import { missingPerSize, largestPoints, totalsByKey, averageBillOf, formatMargin, marginPercentOf, periodLabelOf, profitOf, salesPerPeriod, salesPerStore, stockPerGroup, stockPerStore, stockSizeTable } from "./reportFigures";

function salesRow(periodStart: string, storeId: string, netSalesAmount: number, costAmount: number): SalesSummaryRowResponse {
  return { periodStart, storeId, storeName: `Store ${storeId}`, invoiceCount: 1, grossAmount: netSalesAmount, discountAmount: 0, returnAmount: 0, netSalesAmount, costAmount };
}

function stockRow(groupKey: string, storeId: string, pieceCount: number, costValueAmount: number, saleValueAmount: number): StockPositionRowResponse {
  return { groupKey, groupName: `Group ${groupKey}`, storeId, storeName: `Store ${storeId}`, pieceCount, costValueAmount, saleValueAmount };
}

describe("figures of the sales reports", () => {
  it("works out profit, margin and the average bill", () => {
    expect(profitOf(2_500, 1_250)).toBe(1_250);
    expect(marginPercentOf(2_500, 1_250)).toBe(50);
    expect(marginPercentOf(3_000, 2_000)).toBe(33.3);
    expect(marginPercentOf(0, 100)).toBeNull();
    expect(averageBillOf(2_500, 2)).toBe(1_250);
    expect(averageBillOf(2_500, 0)).toBe(0);
    expect(formatMargin(33.3)).toBe("33.3%");
    expect(formatMargin(null)).toBe("");
  });

  it("adds the stores of one period together, oldest first, and ranks the stores", () => {
    const rows = [salesRow("2026-11-02", "b", 300, 100), salesRow("2026-11-01", "a", 1_000, 600), salesRow("2026-11-02", "a", 500, 200)];

    const periods = salesPerPeriod(rows, (periodStart) => periodStart.slice(8));

    expect(periods).toEqual([
      { key: "2026-11-01", label: "01", first: 1_000, second: 400 },
      { key: "2026-11-02", label: "02", first: 800, second: 500 },
    ]);
    expect(salesPerStore(rows).map((point) => [point.label, point.first])).toEqual([["Store a", 1_500], ["Store b", 300]]);
  });

  it("labels a period by its kind", () => {
    const weekOf = (date: string) => `Week of ${date}`;
    expect(periodLabelOf("2026-11-05", "DAY", "en", weekOf)).toBe("Nov 5");
    expect(periodLabelOf("2026-11-02", "WEEK", "en", weekOf)).toBe("Week of Nov 2");
    expect(periodLabelOf("2026-11-01", "MONTH", "en", weekOf)).toBe("Nov 2026");
  });
});

describe("figures of the stock position", () => {
  it("adds the stores of a group together and ranks the groups by sale value", () => {
    const rows = [stockRow("x", "a", 10, 1_000, 2_000), stockRow("y", "a", 5, 500, 5_000), stockRow("x", "b", 2, 200, 400)];

    const groups = stockPerGroup(rows);

    expect(groups.map((group) => [group.key, group.pieceCount, group.costValue, group.saleValue])).toEqual([["y", 5, 500, 5_000], ["x", 12, 1_200, 2_400]]);
    expect(stockPerStore(rows).map((point) => [point.label, point.first, point.second])).toEqual([["Store a", 7_000, 1_500], ["Store b", 400, 200]]);
  });
});

describe("totals by key", () => {
  it("adds rows with the same key, keeps their order, and ranks the largest without the empty ones", () => {
    const rows = [
      { kind: "a", name: "A", pieces: 2, extra: 1 },
      { kind: "b", name: "B", pieces: 0, extra: 0 },
      { kind: "a", name: "A", pieces: 3, extra: 4 },
      { kind: "c", name: "C", pieces: 9, extra: 0 },
    ];

    const points = totalsByKey(rows, (row) => row.kind, (row) => row.name, (row) => row.pieces, (row) => row.extra);

    expect(points).toEqual([
      { key: "a", label: "A", first: 5, second: 5 },
      { key: "b", label: "B", first: 0, second: 0 },
      { key: "c", label: "C", first: 9, second: 0 },
    ]);
    expect(largestPoints(points, 5).map((point) => point.key)).toEqual(["c", "a"]);
    expect(largestPoints(points, 1).map((point) => point.key)).toEqual(["c"]);
  });
});

describe("missing sizes of the cut size report", () => {
  it("counts the articles lacking each size, in size order", () => {
    expect(missingPerSize([{ missingSizes: "41, 9" }, { missingSizes: "41" }]).map((point) => [point.label, point.first])).toEqual([["9", 1], ["41", 2]]);
  });
});

describe("stockSizeTable", () => {
  it("puts the stores of one product size beside each other", () => {
    const table = stockSizeTable([stockRow("v1", "s1", 2, 100, 200), stockRow("v1", "s2", 3, 150, 300), stockRow("v2", "s2", 1, 50, 100)]);

    expect(table.stores.map((store) => store.id).sort()).toEqual(["s1", "s2"]);
    expect(table.lines.map((line) => [line.key, line.pieceCount])).toEqual([["v1", 5], ["v2", 1]]);
    expect(table.lines[0].piecesByStore).toEqual({ s1: 2, s2: 3 });
  });
});
