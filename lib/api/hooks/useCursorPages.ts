"use client";

import { useState } from "react";

export type CursorPages = {
  // 1 for the first page: how many pages were passed on the way, plus this one.
  pageNumber: number;
  // Sent with the request. Undefined on the first page.
  cursor: string | undefined;
  goToNextPage: (nextCursor: string) => void;
  goToPreviousPage: () => void;
  goToFirstPage: () => void;
};

// Where a screen is in a cursor-paged list. The server gives each page the cursor of the page after it; the cursors passed on the way are kept, so
// Previous asks for an earlier page again. A change of `listKey` (the filters, the order, the page size) starts at the first page in the same
// render, so a cursor is never sent along with a list it does not belong to.
export function useCursorPages(listKey: string): CursorPages {
  const [visited, setVisited] = useState<{ listKey: string; cursors: readonly string[] }>({ listKey, cursors: [] });
  // Adjusting state while rendering, not in an effect.
  if (visited.listKey !== listKey) setVisited({ listKey, cursors: [] });
  const cursors = visited.listKey === listKey ? visited.cursors : [];

  return {
    pageNumber: cursors.length + 1,
    cursor: cursors[cursors.length - 1],
    goToNextPage: (nextCursor) => setVisited({ listKey, cursors: [...cursors, nextCursor] }),
    goToPreviousPage: () => setVisited({ listKey, cursors: cursors.slice(0, -1) }),
    goToFirstPage: () => setVisited({ listKey, cursors: [] }),
  };
}
