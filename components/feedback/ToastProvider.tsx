"use client";

import { X } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { ToneNames, toneNoticeClassNames } from "@/lib/design/semanticTones";
import { useTranslation } from "@/lib/i18n/useTranslation";
import {
  dismissToast,
  getServerToastsSnapshot,
  getToastsSnapshot,
  showToast,
  subscribeToToasts,
} from "@/lib/toast/toastStore";
import { TOAST_REGION_ATTRIBUTE } from "@/lib/toast/toastRegion";
import { cn } from "@/lib/utils";

// Shows the toasts. Mounted once in app/layout.tsx; show a toast from anywhere with useToast().showToast(...).
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
}

// The corner the toasts appear in. An error is announced to screen readers at once (role="alert"), the others politely.
export function ToastViewport() {
  const toasts = useSyncExternalStore(subscribeToToasts, getToastsSnapshot, getServerToastsSnapshot);
  const { translateMessage } = useTranslation();

  return (
    <div
      {...{ [TOAST_REGION_ATTRIBUTE]: "" }}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-end gap-2 p-4 sm:items-end print:hidden"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.tone === ToneNames.danger ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border bg-background px-4 py-3 text-sm shadow-lg",
            toneNoticeClassNames[toast.tone],
          )}
        >
          <span className="flex-1 whitespace-pre-line">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                dismissToast(toast.id);
                toast.action?.run();
              }}
              className="shrink-0 rounded font-semibold underline underline-offset-2"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label={translateMessage("toast.dismiss")}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

// Stable functions: safe to use in effects and callbacks.
export function useToast() {
  return { showToast, dismissToast };
}
