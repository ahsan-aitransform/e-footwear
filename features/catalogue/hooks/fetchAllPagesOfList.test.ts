import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetchMock } from "@/tests/support/fetchMock";
import { fetchAllPagesOfList } from "./fetchAllPagesOfList";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchAllPagesOfList", () => {
  it("follows the cursor of each page until the last page and keeps the filters", async () => {
    const requests = installFetchMock((request) =>
      request.url.includes("cursor=second")
        ? { body: { items: [{ id: "3" }], pageSize: 200, totalCount: 3, nextCursor: null } }
        : { body: { items: [{ id: "1" }, { id: "2" }], pageSize: 200, totalCount: 3, nextCursor: "second" } },
    );

    const result = await fetchAllPagesOfList<{ id: string }>("/products/variants", { storeId: "s1" });

    expect(result).toEqual({ ok: true, rows: [{ id: "1" }, { id: "2" }, { id: "3" }] });
    expect(requests.map((request) => request.url)).toEqual([
      "/api/v1/products/variants?storeId=s1&pageSize=200",
      "/api/v1/products/variants?storeId=s1&cursor=second&pageSize=200",
    ]);
  });
});
