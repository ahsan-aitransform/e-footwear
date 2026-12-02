import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CommissionSummaryRowResponse } from "@/features/commissions/types/commissionTypes";
import { CommissionSummaryCharts } from "./ReportChartSections";

function summaryRow(staffId: string, staffName: string, netAmount: number): CommissionSummaryRowResponse {
  return { staffId, staffCode: staffId, staffName, baseAmount: 0, earnedAmount: netAmount, reversedAmount: 0, netAmount, pendingAmount: 0, approvedAmount: 0, paidAmount: 0, storeId: "s", storeName: "Main" };
}

describe("report chart sections", () => {
  it("draws the commission chart with a title, and nothing when no one earned anything", () => {
    const { rerender } = render(<CommissionSummaryCharts rows={[summaryRow("a", "Ali", 500), summaryRow("b", "Sana", 0)]} />);
    expect(screen.getByText("Commission earned, by person")).toBeInTheDocument();

    rerender(<CommissionSummaryCharts rows={[summaryRow("b", "Sana", 0)]} />);
    expect(screen.queryByText("Commission earned, by person")).not.toBeInTheDocument();
  });
});
