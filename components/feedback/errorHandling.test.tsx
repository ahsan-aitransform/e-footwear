import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { dismissToast, getToastsSnapshot, showErrorToast } from "@/lib/toast/toastStore";
import { useErrorMessage } from "@/lib/toast/useErrorMessage";
import { installFetchMock } from "@/tests/support/fetchMock";
import { resetBrowserStateForTests } from "@/tests/support/sessionFixtures";
import { FormResultNotice, InlineNotice } from "./InlineNotice";
import { ScreenError } from "./ScreenError";
import { UnexpectedErrorNotifier } from "./UnexpectedErrorNotifier";

// The test setup draws the toasts, as the application does.

function TwoLists() {
  const first = useApiQuery<string[]>("/first");
  const second = useApiQuery<string[]>("/second");
  return <p>{[...(first.data ?? []), ...(second.data ?? [])].join(",")}</p>;
}

function SaveButton() {
  const [, setMessage] = useErrorMessage();
  return <button type="button" onClick={() => setMessage("Enter a quantity.")}>Save</button>;
}

function DialogWithError() {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent>
        <DialogTitle>Add bags</DialogTitle>
        <FormResultNotice errorMessage="Say why the bags are removed." />
      </DialogContent>
    </Dialog>
  );
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("errors are toasts", () => {
  it("shows an error of a screen as one toast, not as a box inside it", () => {
    render(
      <div data-testid="screen">
        <FormResultNotice errorMessage="The store was not found." />
        <InlineNotice>
          <span>Line 1 is empty.</span>
          <span>Choose a customer.</span>
        </InlineNotice>
      </div>,
    );
    expect(screen.getByTestId("screen")).toBeEmptyDOMElement();
    expect(getToastsSnapshot().map((toast) => toast.text)).toEqual(["The store was not found.", "Line 1 is empty.\nChoose a customer."]);
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("shows the same error again when the action fails again, and never twice at once", async () => {
    const user = userEvent.setup();
    render(<SaveButton />);

    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getAllByRole("alert")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a quantity.");
  });

  it("treats two server faults that differ only in their reference as one message", () => {
    act(() => {
      showErrorToast("Something went wrong. (Reference: abcdef12)");
      showErrorToast("Something went wrong. (Reference: 0099aabb)");
    });
    expect(getToastsSnapshot().map((toast) => toast.text)).toEqual(["Something went wrong. (Reference: 0099aabb)"]);
    act(() => dismissToast(getToastsSnapshot()[0].id));
  });

  it("keeps a dialog open when its error toast is closed", async () => {
    const user = userEvent.setup();
    render(<DialogWithError />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Say why the bags are removed.");

    await user.click(screen.getByRole("button", { name: "Dismiss", hidden: true }));

    expect(screen.queryByRole("alert", { hidden: true })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { hidden: true })).toBeInTheDocument();
  });

  it("toasts several loads that failed once, and loads them all again on Try again", async () => {
    let isDown = true;
    installFetchMock((request) => (isDown ? "network-failure" : { body: [request.url.endsWith("/first") ? "one" : "two"] }));
    const user = userEvent.setup();
    render(<TwoLists />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");
    expect(screen.getAllByRole("alert")).toHaveLength(1);

    isDown = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("one,two")).toBeInTheDocument();
  });

  it("toasts a refused load without offering to ask again", async () => {
    installFetchMock(() => ({ status: 403, body: { detail: "You cannot work in this store." } }));
    render(<TwoLists />);

    expect(await screen.findByRole("alert")).toHaveTextContent("You cannot work in this store.");
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("tells the person once about failures nobody caught", async () => {
    render(<UnexpectedErrorNotifier />);
    act(() => {
      window.dispatchEvent(new ErrorEvent("error", { error: new Error("boom") }));
      window.dispatchEvent(new ErrorEvent("error", { error: new Error("boom again") }));
    });
    await waitFor(() => expect(getToastsSnapshot().map((toast) => toast.text)).toEqual(["Something went wrong. Please try again."]));
  });

  it("replaces a crashed screen with a plain message that can be retried, without the technical text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const retry = vi.fn();
    const user = userEvent.setup();
    render(<ScreenError error={new Error("Cannot read properties of undefined")} retry={retry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("This screen could not be shown");
    expect(screen.queryByText(/Cannot read properties/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
