import { act, render } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { clearToastsForTests, dismissToast, getToastsSnapshot } from "@/lib/toast/toastStore";
import { ErrorToast } from "./ErrorToast";

// Next.js keeps a page that was left as hidden (React Activity) and shows it again, with its state, when the person goes back.
function page(mode: "visible" | "hidden", message: string | undefined) {
  return (
    <Activity mode={mode}>
      <ErrorToast message={message} />
    </Activity>
  );
}

const shownTexts = () => getToastsSnapshot().map((toast) => toast.text);
const dismissAll = () => act(() => getToastsSnapshot().forEach((toast) => dismissToast(toast.id)));

afterEach(() => clearToastsForTests());

describe("ErrorToast", () => {
  it("does not tell an old error again when the person comes back to the page", () => {
    const view = render(page("visible", "It cannot be deleted."));
    expect(shownTexts()).toEqual(["It cannot be deleted."]);
    dismissAll();

    view.rerender(page("hidden", "It cannot be deleted."));
    view.rerender(page("visible", "It cannot be deleted."));

    expect(shownTexts()).toEqual([]);
  });

  it("tells a new error, and the same error again after it was cleared", () => {
    const view = render(page("visible", "First problem."));
    dismissAll();

    view.rerender(page("visible", "Second problem."));
    expect(shownTexts()).toEqual(["Second problem."]);
    dismissAll();

    view.rerender(page("visible", undefined));
    view.rerender(page("visible", "Second problem."));
    expect(shownTexts()).toEqual(["Second problem."]);
  });
});
