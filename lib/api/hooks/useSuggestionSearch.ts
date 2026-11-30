"use client";

import { SEARCH_INPUT_DEBOUNCE_MILLISECONDS, SUGGESTION_MINIMUM_LENGTH } from "@/lib/constants/paginationDefaults";
import { useDebouncedValue } from "./useDebouncedValue";

// For a box that suggests answers from the server while the person types: it asks only after they pause, and only once they have typed at
// least SUGGESTION_MINIMUM_LENGTH characters (spaces at the ends do not count). Every such box uses this hook, so they all behave alike.
export function useSuggestionSearch(typedText: string) {
  const trimmedText = typedText.trim();
  const searchText = useDebouncedValue(trimmedText, SEARCH_INPUT_DEBOUNCE_MILLISECONDS);
  const isTooShort = trimmedText.length < SUGGESTION_MINIMUM_LENGTH;
  return {
    // What to send to the server.
    searchText,
    // true when suggestions may be requested and shown.
    isReady: !isTooShort && searchText.length >= SUGGESTION_MINIMUM_LENGTH,
    isTooShort,
  };
}
