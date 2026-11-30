// The corner the toasts are shown in. A press there belongs to the toast, so an open dialog must not treat it as a press outside itself.
export const TOAST_REGION_ATTRIBUTE = "data-toast-region";

export function isInsideToastRegion(target: EventTarget | null | undefined): boolean {
  return target instanceof Element && target.closest(`[${TOAST_REGION_ATTRIBUTE}]`) !== null;
}
