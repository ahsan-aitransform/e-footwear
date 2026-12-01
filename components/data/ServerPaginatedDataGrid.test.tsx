import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFetchMock, type RecordedRequest } from "@/tests/support/fetchMock";
import { buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import { ServerPaginatedDataGrid } from "./ServerPaginatedDataGrid";

type Row = { id: string; name: string };

const page = { items: [{ id: "1", name: "Sandal" }], pageSize: 25, totalCount: 1, nextCursor: null };

function grid(statusCode: string, onSearch?: () => void) {
  return (
    <ServerPaginatedDataGrid<Row>
      path="/things"
      columns={[{ key: "name", header: "Name", render: (row) => row.name }]}
      getRowKey={(row) => row.id}
      caption="Things"
      emptyTitle="Nothing"
      filters={{ statusCode }}
      onSearch={onSearch}
    />
  );
}

async function openGrid(statusCode: string, onSearch?: () => void) {
  const session = buildCompanyUserSession();
  await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : { body: page })));
  const requests: RecordedRequest[] = installFetchMock(() => ({ body: page }));
  const view = render(grid(statusCode, onSearch));
  await screen.findByText("Sandal");
  const listUrls = () => requests.filter((request) => request.url.includes("/things")).map((request) => request.url);
  return { view, listUrls };
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ServerPaginatedDataGrid searching", () => {
  it("asks the server for a typed text and a changed filter only when Search is pressed", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const { view, listUrls } = await openGrid("ACTIVE", onSearch);
    expect(listUrls()).toHaveLength(1);

    await user.type(screen.getByRole("searchbox"), "San");
    view.rerender(grid("INACTIVE", onSearch));
    // longer than the old pause after which typing used to search by itself
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(listUrls()).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(listUrls()).toHaveLength(2));
    expect(listUrls()[1]).toContain("statusCode=INACTIVE");
    expect(listUrls()[1]).toContain("San");
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("searches on Enter, and asks again when nothing changed", async () => {
    const user = userEvent.setup();
    const { listUrls } = await openGrid("ACTIVE");

    await user.type(screen.getByRole("searchbox"), "{Enter}");
    await waitFor(() => expect(listUrls()).toHaveLength(2));
    await user.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(listUrls()).toHaveLength(3));
  });
});

describe("ServerPaginatedDataGrid paging", () => {
  // Three pages of one row each; the cursor in the request says which one is wanted.
  const answers: Record<string, { name: string; nextCursor: string | null }> = {
    "": { name: "Sandal", nextCursor: "second" },
    second: { name: "Loafer", nextCursor: "third" },
    third: { name: "Sneaker", nextCursor: null },
  };
  const answer = (url: string) => {
    const found = answers[new URL(url, "http://localhost").searchParams.get("cursor") ?? ""];
    return { items: [{ id: found.name, name: found.name }], pageSize: 25, totalCount: 51, nextCursor: found.nextCursor };
  };

  async function openThreePages() {
    const session = buildCompanyUserSession();
    await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : { body: answer(request.url) })));
    const requests: RecordedRequest[] = installFetchMock((request) => ({ body: answer(request.url) }));
    const view = render(grid("ACTIVE"));
    await screen.findByText("Sandal");
    const lastListUrl = () => requests.filter((request) => request.url.includes("/things")).at(-1)?.url ?? "";
    return { view, requests, lastListUrl };
  }

  const button = (name: string) => screen.getByRole("button", { name });

  it("goes forward with the cursor of each page and back with the cursors passed on the way", async () => {
    const user = userEvent.setup();
    const { lastListUrl } = await openThreePages();
    expect(lastListUrl()).not.toContain("cursor=");
    expect(button("Previous page")).toBeDisabled();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();

    await user.click(button("Next page"));
    await screen.findByText("Loafer");
    expect(lastListUrl()).toContain("cursor=second");

    await user.click(button("Next page"));
    await screen.findByText("Sneaker");
    expect(lastListUrl()).toContain("cursor=third");
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
    expect(button("Next page")).toBeDisabled();

    await user.click(button("Previous page"));
    await screen.findByText("Loafer");
    expect(lastListUrl()).toContain("cursor=second");
    await user.click(button("Previous page"));
    await screen.findByText("Sandal");
    expect(lastListUrl()).not.toContain("cursor=");
  });

  it("starts at the first page for another search, never sending the old cursor with it", async () => {
    const user = userEvent.setup();
    const { view, requests } = await openThreePages();
    await user.click(button("Next page"));
    await screen.findByText("Loafer");

    view.rerender(grid("INACTIVE"));
    await user.click(button("Search"));
    await screen.findByText("Sandal");

    const searched = requests.filter((request) => request.url.includes("statusCode=INACTIVE"));
    expect(searched.length).toBeGreaterThan(0);
    expect(searched.every((request) => !request.url.includes("cursor="))).toBe(true);
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });
});
