import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

// Opens the filter dialog of the page being tested (the button also carries the number of filters in force).
export async function openFilters(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: /^Filters/ }));
}
