import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { searchRows, useReportSearch } from "./useReportSearch";

const rows = [
  { productId: "abc-1", name: "Oxford", size: "8", pieces: 3 },
  { productId: "abc-2", name: "Sandal", size: "9", pieces: 12 },
];

function Report() {
  const search = useReportSearch(rows);
  return (
    <>
      {search.searchBar}
      <ul>
        {search.visibleRows.map((row) => (
          <li key={row.productId}>{row.name}</li>
        ))}
      </ul>
    </>
  );
}

describe("report search", () => {
  it("needs every word in some field and ignores ids", () => {
    expect(searchRows(rows, "  ")).toBe(rows);
    expect(searchRows(rows, "SAND 9")).toEqual([rows[1]]);
    expect(searchRows(rows, "oxford 9")).toEqual([]);
    expect(searchRows(rows, "abc")).toEqual([]);
    expect(searchRows(rows, "paid", (row) => (row.pieces > 5 ? ["Paid"] : []))).toEqual([rows[1]]);
  });

  it("filters on Search and shows everything again when the box is cleared", async () => {
    const user = userEvent.setup();
    render(<Report />);
    const box = screen.getByRole("searchbox");
    await user.type(box, "sandal{Enter}");
    expect(screen.queryByText("Oxford")).toBeNull();
    expect(screen.getByText("Sandal")).toBeTruthy();
    await user.clear(box);
    expect(screen.getByText("Oxford")).toBeTruthy();
  });
});
