import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import type { CurrentSessionResponse } from "@/lib/types/session";
import { installFetchMock } from "@/tests/support/fetchMock";
import { TEST_STORE_ID, buildCompanyUserSession, resetBrowserStateForTests, seedVerifiedSession } from "@/tests/support/sessionFixtures";
import type { AskAiStatusResponse, AskAiStreamEvent } from "../types";
import { AskAiPage } from "./AskAiPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/dashboard/ask-ai" }));

const session: CurrentSessionResponse = buildCompanyUserSession({
  grantedPermissionCodes: [PermissionCodes.DASHBOARDS.ASK_AI.VIEW],
  hasAccessToAllStores: true,
  accessibleStoreIds: [TEST_STORE_ID],
});

type SentRequest = { url: string; body: unknown };

// Answers /ask-ai/status with the given status and /ask-ai/questions with the given events as newline-delimited JSON.
async function openAskAi(status: AskAiStatusResponse, events: AskAiStreamEvent[] = []) {
  await seedVerifiedSession(session, () => installFetchMock((request) => (request.url.endsWith("/auth/me") ? { body: session } : { status: 404 })));
  const sent: SentRequest[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      sent.push({ url, body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined });
      if (url.endsWith("/auth/me")) return Response.json(session);
      if (url.endsWith("/ask-ai/status")) return Response.json(status);
      if (url.endsWith("/ask-ai/questions")) {
        const text = events.map((event) => JSON.stringify(event)).join("\n") + "\n";
        return new Response(text, { status: 200, headers: { "Content-Type": "application/x-ndjson" } });
      }
      return new Response(null, { status: 404 });
    }),
  );
  render(<AskAiPage />);
  return sent;
}

beforeEach(async () => {
  await resetBrowserStateForTests();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AskAiPage", () => {
  it("explains that Ask AI is not set up and hides the question box", async () => {
    await openAskAi({ isConfigured: false, modelName: "", questionsLeftThisHour: 0 });
    expect(await screen.findByText(/Ask AI is not set up/i)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("sends the question and shows the streamed answer with the queries it ran", async () => {
    const sent = await openAskAi({ isConfigured: true, modelName: "openai/gpt-oss-120b", questionsLeftThisHour: 30 }, [
      { type: "status", code: "RUNNING_QUERY" },
      { type: "step", step: { tool: "run_sql", sql: "select product_name from ask_ai.sale_lines", succeeded: true, rowCount: 1, durationMilliseconds: 7 } },
      { type: "text", text: "Shoe A" },
      { type: "done", answer: "| Product | Pairs |\n|---|---|\n| Shoe A | 12 |" },
    ]);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox"), "Which shoe sold most this month?{Enter}");

    const chat = await screen.findByRole("list", { name: /questions and answers/i });
    expect(within(chat).getByText("Which shoe sold most this month?")).toBeInTheDocument();
    await waitFor(() => expect(within(chat).getByRole("table")).toBeInTheDocument());
    expect(within(chat).getByRole("cell", { name: "12" })).toBeInTheDocument();
    expect(screen.getByText(/29 questions left/)).toBeInTheDocument();

    const question = sent.find((request) => request.url.endsWith("/ask-ai/questions"));
    expect(question?.body).toEqual({ question: "Which shoe sold most this month?", history: [], languageCode: "en" });
  });

  it("shows a translated message when the answer ends with an error", async () => {
    await openAskAi({ isConfigured: true, modelName: "openai/gpt-oss-120b", questionsLeftThisHour: 30 }, [
      { type: "error", code: "PROVIDER_LIMIT_REACHED", text: "limit" },
    ]);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox"), "Total sales today?{Enter}");
    expect(await screen.findByText(/free AI limit was reached/i)).toBeInTheDocument();
  });

  it("does not send a question that is too short", async () => {
    const sent = await openAskAi({ isConfigured: true, modelName: "m", questionsLeftThisHour: 30 });
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox"), "hi{Enter}");
    expect(sent.some((request) => request.url.endsWith("/ask-ai/questions"))).toBe(false);
  });
});
