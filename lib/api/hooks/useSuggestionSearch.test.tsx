import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSuggestionSearch } from "./useSuggestionSearch";

describe("suggestion search", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const typing = () => renderHook((text: string) => useSuggestionSearch(text), { initialProps: "" });
  const pause = () => act(() => vi.advanceTimersByTime(300));

  it("does not search before three characters, spaces not counted", () => {
    const { result, rerender } = typing();
    rerender("  ab  ");
    pause();
    expect(result.current).toMatchObject({ isReady: false, isTooShort: true });
  });

  it("searches only after the typing pauses, with the text of that moment", () => {
    const { result, rerender } = typing();
    rerender("san");
    expect(result.current.isReady).toBe(false);
    act(() => vi.advanceTimersByTime(200));
    rerender("sand");
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.isReady).toBe(false);
    pause();
    expect(result.current).toMatchObject({ isReady: true, searchText: "sand" });
  });

  it("stops at once when the text becomes too short again", () => {
    const { result, rerender } = typing();
    rerender("sandal");
    pause();
    rerender("sa");
    expect(result.current.isReady).toBe(false);
  });
});
