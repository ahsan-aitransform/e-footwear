import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterDialog } from "./FilterDialog";

describe("filter dialog", () => {
  it("shows the fields only after Filters is pressed, and closes once the search is asked for", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <FilterDialog onSubmit={onSubmit} activeCount={2}>
        <input aria-label="City" />
      </FilterDialog>,
    );
    expect(screen.queryByLabelText("City")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Filters\s*2$/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("City")).not.toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: "Search" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("stays open when a check refuses what was chosen", async () => {
    const user = userEvent.setup();
    render(
      <FilterDialog onSubmit={() => false}>
        <input aria-label="City" />
      </FilterDialog>,
    );

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole("button", { name: "Search" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("clears the filters and closes", async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    render(
      <FilterDialog onSubmit={() => true} onClear={onClear}>
        <input aria-label="City" />
      </FilterDialog>,
    );

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(await screen.findByRole("button", { name: "Clear filters" }));

    expect(onClear).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
