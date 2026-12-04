import type { ReactNode } from "react";

export type DataGridColumnAlignment = "start" | "center" | "end";

// One column of a data grid. `key` is also the sort key sent to the server as ?sort=<key> or ?sort=-<key>.
export type DataGridColumn<TRow> = {
  key: string;
  // Already translated.
  header: string;
  render: (row: TRow) => ReactNode;
  // Server-sorted grids set this to true. In a client-sorted grid (no onSortChange) every column whose key is a plain field of
  // the row (text, number, date text) sorts on its own; set false to switch sorting off for a column.
  isSortable?: boolean;
  // What a client-sorted grid sorts by when the key is not a plain field of the row (a joined text, a computed number).
  sortValue?: (row: TRow) => string | number | boolean | null | undefined;
  alignment?: DataGridColumnAlignment;
  // Shown in the totals row under this column (amount columns).
  totalCell?: ReactNode;
  // A secondary column: hidden on small screens.
  isSecondary?: boolean;
  // Already translated. Neighbouring columns with the same group share one heading above their own headings.
  // A group can be collapsed by its heading. These columns stay visible then; a group with none shows one narrow "…" column.
  group?: string;
  isShownWhenGroupCollapsed?: boolean;
};

// The columns left on screen when the named groups are collapsed.
export function columnsWithCollapsedGroups<TRow>(columns: readonly DataGridColumn<TRow>[], collapsedGroups: ReadonlySet<string>): DataGridColumn<TRow>[] {
  const visible: DataGridColumn<TRow>[] = [];
  const handled = new Set<string>();
  for (const column of columns) {
    if (!column.group || !collapsedGroups.has(column.group)) {
      visible.push(column);
      continue;
    }
    if (handled.has(column.group)) continue;
    handled.add(column.group);
    const kept = columns.filter((candidate) => candidate.group === column.group && candidate.isShownWhenGroupCollapsed);
    visible.push(...(kept.length > 0 ? kept : [{ key: `collapsed-${column.group}`, header: "", group: column.group, isSortable: false, render: () => "…" }]));
  }
  return visible;
}

// The headings of the groups in the order of the columns; a column without a group gets an empty cell.
export function columnGroupsOf<TRow>(columns: readonly DataGridColumn<TRow>[]): { header: string; span: number }[] {
  const groups: { header: string; span: number }[] = [];
  for (const column of columns) {
    const header = column.group ?? "";
    const last = groups[groups.length - 1];
    if (last && last.header === header) last.span += 1;
    else groups.push({ header, span: 1 });
  }
  return groups;
}
