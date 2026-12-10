import { describe, expect, it } from "vitest";
import type { ChatTurn } from "../types";
import { applyAskAiEvent, conversationHistory, MAXIMUM_CONVERSATION_TURNS } from "./applyAskAiEvent";

const asking: ChatTurn = { id: "turn-1", question: "Best seller?", answer: "", steps: [], progress: null, state: "asking" };

describe("applyAskAiEvent", () => {
  it("builds the answer from progress, text, reset, step and done events", () => {
    let turn = applyAskAiEvent(asking, { type: "status", code: "THINKING" });
    expect(turn.progress).toEqual({ code: "THINKING", waitSeconds: undefined });
    turn = applyAskAiEvent(turn, { type: "text", text: "Let me check" });
    turn = applyAskAiEvent(turn, { type: "reset" });
    expect(turn.answer).toBe("");
    turn = applyAskAiEvent(turn, { type: "step", step: { tool: "run_sql", sql: "select 1", succeeded: true, rowCount: 1, durationMilliseconds: 4 } });
    turn = applyAskAiEvent(turn, { type: "text", text: "Shoe " });
    turn = applyAskAiEvent(turn, { type: "text", text: "A" });
    expect(turn.answer).toBe("Shoe A");
    turn = applyAskAiEvent(turn, { type: "done", answer: "Shoe A sold most." });
    expect(turn).toMatchObject({ answer: "Shoe A sold most.", state: "answered", progress: null });
    expect(turn.steps).toHaveLength(1);
  });

  it("marks the turn failed on an error event", () => {
    const turn = applyAskAiEvent({ ...asking, progress: { code: "RUNNING_QUERY" } }, { type: "error", code: "TOO_MANY_STEPS", text: "Too many steps" });
    expect(turn).toMatchObject({ state: "failed", progress: null, errorCode: "TOO_MANY_STEPS", errorMessage: "Too many steps" });
  });
});

describe("conversationHistory", () => {
  it("sends only the last answered turns", () => {
    const turns: ChatTurn[] = Array.from({ length: 6 }, (_, index) => ({ ...asking, id: `t${index}`, question: `q${index}`, answer: `a${index}`, state: "answered" }));
    turns.push({ ...asking, id: "failed", state: "failed", answer: "partial" });
    const history = conversationHistory(turns);
    expect(history).toHaveLength(MAXIMUM_CONVERSATION_TURNS);
    expect(history[0]).toEqual({ question: "q2", answer: "a2" });
    expect(history.at(-1)).toEqual({ question: "q5", answer: "a5" });
  });
});
