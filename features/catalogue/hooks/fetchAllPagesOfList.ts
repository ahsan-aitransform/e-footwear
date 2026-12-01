import { apiRequest } from "@/lib/api/apiRequest";
import { normalisePagedResponse, type ApiPagedResponse } from "@/lib/api/normalisePagedResponse";
import type { QueryStringParameters } from "@/lib/api/queryString";
import { MAXIMUM_PAGE_SIZE, QueryStringParameterNames } from "@/lib/constants/paginationDefaults";
import type { ApiProblem } from "@/lib/types/apiProblem";

// Reads every page of a list (for an export): the filters stay, the pages are walked at the largest page size.
export async function fetchAllPagesOfList<TRow>(
  path: string,
  filters: QueryStringParameters,
): Promise<{ ok: true; rows: TRow[] } | { ok: false; problem: ApiProblem }> {
  const rows: TRow[] = [];
  let cursor: string | undefined;
  do {
    const result = await apiRequest<ApiPagedResponse<TRow>>(path, {
      query: { ...filters, [QueryStringParameterNames.cursor]: cursor, [QueryStringParameterNames.pageSize]: MAXIMUM_PAGE_SIZE },
    });
    if (!result.ok) return { ok: false, problem: result.problem };
    const paged = normalisePagedResponse(result.data);
    rows.push(...(paged?.items ?? []));
    cursor = paged?.nextCursor ?? undefined;
  } while (cursor !== undefined);
  return { ok: true, rows };
}
