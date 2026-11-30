// Short messages that appear in a corner and disappear by themselves (a record was saved, a page was refused, something failed).
// An external store, so any code (a hook, a guard, a plain function) can show a toast without React state.
import type { ToneName } from "@/lib/design/semanticTones";

export type ToastAction = { label: string; run: () => void };

export type ToastMessage = {
  id: number;
  tone: ToneName;
  text: string;
  action?: ToastAction;
};

export const TOAST_VISIBLE_MILLISECONDS = 6000;
// An error takes longer to read and to act on.
export const ERROR_TOAST_VISIBLE_MILLISECONDS = 12000;
// More errors than this at once cover the screen: the oldest one goes.
export const MAXIMUM_ERROR_TOASTS = 4;

const listeners = new Set<() => void>();
// React compares snapshots by identity: a snapshot function must return the SAME object while nothing changed,
// otherwise useSyncExternalStore reports an infinite loop. That is why the server value is one shared constant.
const NO_TOASTS: readonly ToastMessage[] = [];
let toasts: readonly ToastMessage[] = NO_TOASTS;
let nextToastId = 1;
const dismissalTimers = new Map<number, number>();

function publish(next: readonly ToastMessage[]): void {
  toasts = next;
  listeners.forEach((listener) => listener());
}

export function getToastsSnapshot(): readonly ToastMessage[] {
  return toasts;
}

export function getServerToastsSnapshot(): readonly ToastMessage[] {
  return NO_TOASTS;
}

export function subscribeToToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dismissToast(id: number): void {
  publish(toasts.filter((toast) => toast.id !== id));
}

function dismissLater(id: number, milliseconds: number): void {
  if (typeof window === "undefined") return;
  window.clearTimeout(dismissalTimers.get(id));
  dismissalTimers.set(id, window.setTimeout(() => dismissToast(id), milliseconds));
}

// Two server faults differ only in the reference at the end; to the person they are the same message.
const withoutReference = (text: string) => text.replace(/\s*\([^()]*: [0-9a-f]{8}\)$/i, "");

export function showToast(text: string, tone: ToneName = "info", action?: ToastAction): number {
  const isError = tone === "danger";
  // The same error again (several lists failing for one reason, a button pressed twice) stays one toast, shown for longer.
  const shown = isError ? toasts.find((toast) => toast.tone === tone && withoutReference(toast.text) === withoutReference(text)) : undefined;
  if (shown) {
    publish(toasts.map((toast) => (toast === shown ? { ...shown, text, action: action ?? shown.action } : toast)));
    dismissLater(shown.id, ERROR_TOAST_VISIBLE_MILLISECONDS);
    return shown.id;
  }
  const id = nextToastId++;
  let next: readonly ToastMessage[] = [...toasts, { id, tone, text, action }];
  const errors = next.filter((toast) => toast.tone === "danger");
  if (errors.length > MAXIMUM_ERROR_TOASTS) next = next.filter((toast) => toast !== errors[0]);
  publish(next);
  dismissLater(id, isError ? ERROR_TOAST_VISIBLE_MILLISECONDS : TOAST_VISIBLE_MILLISECONDS);
  return id;
}

export function showErrorToast(text: string, action?: ToastAction): number {
  return showToast(text, "danger", action);
}

export function clearToastsForTests(): void {
  dismissalTimers.forEach((timer) => window.clearTimeout(timer));
  dismissalTimers.clear();
  publish(NO_TOASTS);
}
