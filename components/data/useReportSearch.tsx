"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { SearchButton } from "@/components/forms/SearchButton";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n/useTranslation";

// Row fields that only identify a record; nobody searches by them.
const hiddenFieldPattern = /^(id|key)$|(Id|Key)$/;

// The rows that have every word of the search in one of their fields (or in the extra texts, for what the screen shows differently from the row, like a status).
export function searchRows<TRow>(rows: readonly TRow[], searchText: string, extraTextsOf?: (row: TRow) => readonly string[]): readonly TRow[] {
  const words = searchText.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter((row) => {
    const texts = Object.entries(row as Record<string, unknown>)
      .filter(([field, value]) => !hiddenFieldPattern.test(field) && (typeof value === "string" || typeof value === "number"))
      .map(([, value]) => String(value).toLowerCase());
    for (const text of extraTextsOf?.(row) ?? []) texts.push(text.toLowerCase());
    return words.every((word) => texts.some((text) => text.includes(word)));
  });
}

// The search above a report table, looking like the one of the list screens. The report already has all its rows, so it searches them in the browser.
export function useReportSearch<TRow>(rows: readonly TRow[], extraTextsOf?: (row: TRow) => readonly string[]): { visibleRows: readonly TRow[]; isSearching: boolean; searchBar: ReactNode } {
  const { translateMessage } = useTranslation();
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const isSearching = appliedSearch.trim() !== "";
  // extraTextsOf is a new function on every render, so the filtering is not memoised on it.
  const matches = searchRows(rows, appliedSearch, extraTextsOf);
  const matchKey = isSearching ? matches.map((row) => rows.indexOf(row)).join() : "";
  // The same rows keep the same array, so totals memoised on it are not rebuilt on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const visibleRows = useMemo(() => (isSearching ? matches : rows), [rows, isSearching, matchKey]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(searchText);
  }

  const searchBar =
    rows.length === 0 ? null : (
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <form role="search" onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              // Clearing the box brings every row back without pressing Search.
              if (event.target.value === "") setAppliedSearch("");
            }}
            placeholder={translateMessage("dataGrid.searchPlaceholder")}
            aria-label={translateMessage("common.search")}
            className="w-64 max-w-full"
          />
          <SearchButton />
        </form>
      </div>
    );

  return { visibleRows, isSearching, searchBar };
}
