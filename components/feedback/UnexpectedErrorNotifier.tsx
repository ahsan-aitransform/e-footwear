"use client";

import { useEffect } from "react";
import { ToneNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { showToast } from "@/lib/toast/toastStore";

// One message for a burst of failures.
const QUIET_MILLISECONDS = 10_000;

// A failure nobody handled (a button whose work threw, a promise that was never caught) would otherwise do nothing visible. API failures do not
// come here: apiRequest answers them as results.
export function UnexpectedErrorNotifier() {
  const { translateMessage } = useTranslation();
  useEffect(() => {
    let lastShownAt = Number.NEGATIVE_INFINITY;
    function tell(reason: unknown) {
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      if (Date.now() - lastShownAt < QUIET_MILLISECONDS) return;
      lastShownAt = Date.now();
      showToast(translateMessage("errors.somethingWentWrong"), ToneNames.danger);
    }
    const onRejection = (event: PromiseRejectionEvent) => tell(event.reason);
    // Script errors from other origins and layout warnings carry no error object: they are not the person's problem.
    const onError = (event: ErrorEvent) => {
      if (event.error) tell(event.error);
    };
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("error", onError);
    return () => {
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("error", onError);
    };
  }, [translateMessage]);
  return null;
}
