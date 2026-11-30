"use client";

import { useCallback, useState } from "react";
import { showErrorToast } from "./toastStore";

// The error of an action. Setting it shows it as a toast, every time, also when the words are the same as the last time.
export function useErrorMessage(): [string | undefined, (message?: string) => void] {
  const [message, setMessage] = useState<string>();
  const show = useCallback((next?: string) => {
    setMessage(next);
    if (next) showErrorToast(next);
  }, []);
  return [message, show];
}

// The same for a check that finds several problems at once: they are shown in one toast, a line each.
export function useErrorMessages(): [string[], (messages: string[]) => void] {
  const [messages, setMessages] = useState<string[]>([]);
  const show = useCallback((next: string[]) => {
    setMessages(next);
    if (next.length > 0) showErrorToast(next.join("\n"));
  }, []);
  return [messages, show];
}
