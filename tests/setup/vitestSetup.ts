// Runs before every test file: IndexedDB for the session and cache code, jest-dom matchers, automatic cleanup.
import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach } from "vitest";
import { ToastViewport } from "@/components/feedback/ToastProvider";
import { clearToastsForTests } from "@/lib/toast/toastStore";

// jsdom has no ResizeObserver, which the charts use to follow the width of their panel; a chart is drawn at no width here, its table is what tests read.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// The application mounts the toasts once, above every screen; a screen drawn alone in a test gets them the same way.
beforeEach(() => {
  render(createElement(ToastViewport));
});

afterEach(() => {
  cleanup();
  clearToastsForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
});
