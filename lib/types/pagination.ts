// Lists use cursor paging: they are requested with ?cursor=&pageSize=&sort=&search= and answered with PaginatedResponse.
export type SortDirection = "ascending" | "descending";

export type SortState = {
  columnKey: string;
  direction: SortDirection;
};

export type PageRequest = {
  // The nextCursor of the page before this one. Left out on the first page.
  cursor?: string;
  pageSize: number;
  sort?: SortState;
  search?: string;
};

export type PaginatedResponse<TItem> = {
  items: TItem[];
  pageSize: number;
  totalCount: number;
  // Asks for the page after this one. Null on the last page.
  nextCursor: string | null;
};
