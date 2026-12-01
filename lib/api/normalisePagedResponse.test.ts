import { describe, expect, it } from "vitest";
import { normalisePagedResponse } from "./normalisePagedResponse";

describe("normalisePagedResponse", () => {
  it("converts the API's list answer to the screen shape", () => {
    expect(normalisePagedResponse({ items: [{ id: "1" }], pageSize: 25, totalItemCount: 61, nextCursor: "next" })).toEqual({
      items: [{ id: "1" }],
      pageSize: 25,
      totalCount: 61,
      nextCursor: "next",
    });
  });

  it("accepts the screen shape too and fills gaps with safe defaults", () => {
    expect(normalisePagedResponse({ items: [], pageSize: 10, totalCount: 5, nextCursor: null })).toEqual({ items: [], pageSize: 10, totalCount: 5, nextCursor: null });
    expect(normalisePagedResponse({ items: [], pageSize: 10 })).toEqual({ items: [], pageSize: 10, totalCount: 0, nextCursor: null });
    expect(normalisePagedResponse(undefined)).toBeUndefined();
  });
});
