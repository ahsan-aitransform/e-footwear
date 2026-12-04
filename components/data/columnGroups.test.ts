import { describe, expect, it } from "vitest";
import { columnGroupsOf, columnsWithCollapsedGroups } from "./dataGridTypes";

describe("columnGroupsOf", () => {
  it("joins neighbouring columns of one group", () => {
    const column = (key: string, group?: string) => ({ key, header: key, group, render: () => null });
    expect(columnGroupsOf([column("a", "X"), column("b", "X"), column("c"), column("d", "Y")])).toEqual([
      { header: "X", span: 2 },
      { header: "", span: 1 },
      { header: "Y", span: 1 },
    ]);
  });
});

describe("columnsWithCollapsedGroups", () => {
  const column = (key: string, group: string, isShownWhenGroupCollapsed = false) => ({ key, header: key, group, isShownWhenGroupCollapsed, render: () => null });
  const columns = [column("a", "X"), column("b", "X", true), column("c", "Y"), column("d", "Y")];

  it("keeps the marked column, or one placeholder, of a collapsed group", () => {
    expect(columnsWithCollapsedGroups(columns, new Set()).map((c) => c.key)).toEqual(["a", "b", "c", "d"]);
    expect(columnsWithCollapsedGroups(columns, new Set(["X", "Y"])).map((c) => c.key)).toEqual(["b", "collapsed-Y"]);
  });
});
