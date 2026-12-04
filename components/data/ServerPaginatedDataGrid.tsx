"use client";

import { Fragment, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { SearchButton } from "@/components/forms/SearchButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCursorPages } from "@/lib/api/hooks/useCursorPages";
import { usePaginatedQuery } from "@/lib/api/hooks/usePaginatedQuery";
import type { QueryStringParameters } from "@/lib/api/queryString";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from "@/lib/constants/paginationDefaults";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { PageRequest, SortState } from "@/lib/types/pagination";
import { DataGridTable, type DataGridSelection } from "./DataGridTable";
import { FilterDialog } from "./FilterDialog";
import type { DataGridColumn } from "./dataGridTypes";
import { SectionCard } from "@/components/layout/SectionCard";

export type ServerPaginatedDataGridProps<TRow> = {
  // The list endpoint, for example ApiEndpoints.users.list. It must answer { items, pageSize, totalCount, nextCursor }.
  path: string;
  columns: readonly DataGridColumn<TRow>[];
  getRowKey: (row: TRow) => string;
  caption: string;
  emptyTitle: string;
  emptyText?: string;
  // The filters the person chooses on this screen (store, date range, status ...). They reach the server only when Search is pressed.
  filters?: QueryStringParameters;
  // The fields that choose those filters. They are shown in a dialog, opened by the "Filters" button at the end of the toolbar.
  filterFields?: ReactNode;
  // Offers "Clear filters" in that dialog.
  onClearFilters?: () => void;
  // For a screen that sends its filters as fixedFilters: how many are in force. Counted from `filters` when not given.
  activeFilterCount?: number;
  // Parameters that apply at once, because the screen itself sets them: the store being worked in, or filters the screen has already applied with
  // its own Search form. Changing them goes back to page 1.
  fixedFilters?: QueryStringParameters;
  // Change it to ask the server again after a save or delete; the page stays and any ticked rows are cleared.
  refreshKey?: string | number;
  // Called when Search is pressed, for a screen that uses the searched filters elsewhere (an export, totals, an action on the listed rows).
  onSearch?: () => void;
  // The chosen filters cannot be searched yet (a From date after the To date, a required store not chosen).
  isSearchDisabled?: boolean;
  defaultSort?: SortState;
  initialPageSize?: number;
  isSearchEnabled?: boolean;
  searchPlaceholder?: string;
  onRowOpen?: (row: TRow) => void;
  isSelectionEnabled?: boolean;
  onSelectedRowKeysChange?: (selectedRowKeys: ReadonlySet<string>) => void;
  // Totals of the rows on this page (amount columns). The returned cells are matched to columns by column key.
  buildTotalsRow?: (rows: readonly TRow[], totalCount: number) => Record<string, ReactNode>;
  // Buttons shown next to the search box (New, Export, ...).
  toolbarActions?: ReactNode;
  // Keeps the last answer on the device so the list still opens offline.
  offlineCacheName?: string;
  // The search stands on its own above the table's card (reports); the grid then draws that card itself.
  isSearchDetached?: boolean;
};

function DetachedTableCard({ children }: { children: ReactNode }) {
  return (
    <SectionCard isPadded={false}>
      <div className="space-y-3">{children}</div>
    </SectionCard>
  );
}

// A list screen in one component: search box, Search button, sortable columns, server paging, totals row, selection, double-click to
// open, loading/empty/error states, and the saved copy when offline. The server does the sorting, searching and paging (cursor paging: Previous and Next, one page at a time).
// Typing in the search box or choosing a filter asks nothing of the server until Search (or Enter) is pressed, which also asks again when nothing
// changed; paging and sorting work on what was last searched.
export function ServerPaginatedDataGrid<TRow>({
  path,
  columns,
  getRowKey,
  caption,
  emptyTitle,
  emptyText,
  filters,
  filterFields,
  onClearFilters,
  activeFilterCount,
  fixedFilters,
  refreshKey,
  onSearch,
  isSearchDisabled = false,
  defaultSort,
  initialPageSize = DEFAULT_PAGE_SIZE,
  isSearchEnabled = true,
  searchPlaceholder,
  onRowOpen,
  isSelectionEnabled = false,
  onSelectedRowKeysChange,
  buildTotalsRow,
  toolbarActions,
  offlineCacheName,
  isSearchDetached = false,
}: ServerPaginatedDataGridProps<TRow>) {
  const { translateMessage } = useTranslation();
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sort, setSort] = useState<SortState | undefined>(defaultSort);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [selectedRowKeys, setSelectedRowKeys] = useState<ReadonlySet<string>>(new Set());

  // A refresh clears the ticked rows (adjusting state while rendering, not in an effect).
  const [seenRefreshKey, setSeenRefreshKey] = useState(refreshKey);
  if (seenRefreshKey !== refreshKey) {
    setSelectedRowKeys(new Set());
    setSeenRefreshKey(refreshKey);
  }

  // Another search, filter, order or page size is another list, which starts at its first page. A refresh stays on the page.
  const pages = useCursorPages(JSON.stringify({ path, appliedSearch, appliedFilters, fixedFilters, sort, pageSize }));
  const { cursor } = pages;
  const pageRequest = useMemo<PageRequest>(
    () => ({ cursor, pageSize, sort, search: appliedSearch }),
    [cursor, pageSize, sort, appliedSearch],
  );

  const requestFilters = useMemo<QueryStringParameters>(
    () => ({ ...appliedFilters, ...fixedFilters, refreshKey }),
    [appliedFilters, fixedFilters, refreshKey],
  );
  const state = usePaginatedQuery<TRow>(path, { pageRequest, filters: requestFilters, offlineCacheName });
  // The rows of this page are gone (deleted or changed meanwhile): show the page before it.
  if (pages.pageNumber > 1 && state.status === "success" && state.items.length === 0) pages.goToPreviousPage();

  function applySearch() {
    if (isSearchDisabled) return false;
    setAppliedSearch(searchText);
    setAppliedFilters(filters);
    pages.goToFirstPage();
    setSelectedRowKeys(new Set());
    onSelectedRowKeysChange?.(new Set());
    onSearch?.();
    // Pressing Search again with nothing changed still asks the server (the changes above and this make one request).
    state.refetch();
  }
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applySearch();
  }
  // Filters in a dialog bring their own Search button, so a table without a search box needs none beside them.
  const hasSearchButton = isSearchEnabled || (filterFields === undefined && (filters !== undefined || onSearch !== undefined));
  // How many filters the shown rows were searched with.
  const searchedFilterCount = Object.values({ ...appliedFilters }).filter((value) => value !== undefined && value !== null && value !== "" && value !== false).length;

  const totalsCells = buildTotalsRow ? buildTotalsRow(state.items, state.totalCount) : undefined;
  const columnsWithTotals = useMemo(
    () => (totalsCells ? columns.map((column) => ({ ...column, totalCell: totalsCells[column.key] })) : columns),
    [columns, totalsCells],
  );

  const selection: DataGridSelection | undefined = isSelectionEnabled
    ? {
        selectedRowKeys,
        onSelectedRowKeysChange: (next) => {
          setSelectedRowKeys(next);
          onSelectedRowKeysChange?.(next);
        },
      }
    : undefined;

  const hasSearch = appliedSearch.trim() !== "";
  const savedAtText = state.savedAtIsoTimestamp ? new Date(state.savedAtIsoTimestamp).toLocaleString() : "";

  const Frame = isSearchDetached ? DetachedTableCard : Fragment;

  return (
    <div className="space-y-3">
      {(hasSearchButton || toolbarActions || filterFields) && (
        <div className={isSearchDetached ? "flex flex-wrap items-center gap-2 print:hidden" : "flex flex-wrap items-center gap-2 px-5 pt-4 sm:px-6"}>
          {hasSearchButton && (
            <form role="search" onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
              {isSearchEnabled && (
                <Input
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder={searchPlaceholder ?? translateMessage("dataGrid.searchPlaceholder")}
                  aria-label={translateMessage("common.search")}
                  className="w-64 max-w-full"
                />
              )}
              <SearchButton isDisabled={isSearchDisabled} />
            </form>
          )}
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {toolbarActions}
            {filterFields && (
              <FilterDialog onSubmit={applySearch} isSubmitDisabled={isSearchDisabled} activeCount={activeFilterCount ?? searchedFilterCount} onClear={onClearFilters}>
                {filterFields}
              </FilterDialog>
            )}
          </div>
        </div>
      )}

      <Frame>
        {state.source === "cache" && (
          <div className="px-5 sm:px-6">
            <InlineNotice tone={ToneNames.warning}>
              {translateMessage("dataGrid.savedDataNotice", { savedAt: savedAtText })}
            </InlineNotice>
          </div>
        )}

        <DataGridTable
          rows={state.items}
          columns={columnsWithTotals}
          getRowKey={getRowKey}
          caption={caption}
          sort={sort}
          onSortChange={setSort}
          isLoading={state.status === "loading"}
          errorMessage={state.status === "error" ? (state.problem?.message ?? translateMessage("dataGrid.loadFailed")) : undefined}
          emptyTitle={hasSearch ? translateMessage("dataGrid.noRowsMatchingSearch") : emptyTitle}
          emptyText={hasSearch ? undefined : emptyText}
          onRowOpen={onRowOpen}
          selection={selection}
          showTotalsRow={totalsCells !== undefined}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground sm:px-6">
          <span>
            {translateMessage("dataGrid.totalCount", { count: state.totalCount })}
            {selectedRowKeys.size > 0 && ` · ${translateMessage("dataGrid.selectedCount", { count: selectedRowKeys.size })}`}
          </span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <span>{translateMessage("dataGrid.rowsPerPage")}</span>
              <select
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
              >
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pages.pageNumber <= 1}
              onClick={pages.goToPreviousPage}
            >
              {translateMessage("dataGrid.previousPage")}
            </Button>
            <span>{translateMessage("dataGrid.pageStatus", { page: pages.pageNumber, pageCount: Math.max(pages.pageNumber, state.pageCount) })}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              // A saved copy shown offline cannot lead to a further page.
              disabled={!state.nextCursor || state.source === "cache"}
              onClick={() => state.nextCursor && pages.goToNextPage(state.nextCursor)}
            >
              {translateMessage("dataGrid.nextPage")}
            </Button>
          </div>
        </div>
      </Frame>
    </div>
  );
}
