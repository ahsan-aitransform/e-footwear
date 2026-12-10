import type { AskAiStreamEvent, ChatTurn } from "../types";

// What one streamed event does to the turn on screen. Pure, so the order of events is easy to test.
export function applyAskAiEvent(turn: ChatTurn, event: AskAiStreamEvent): ChatTurn {
  switch (event.type) {
    case "status":
      return { ...turn, progress: { code: event.code, waitSeconds: event.waitSeconds } };
    case "text":
      return { ...turn, answer: turn.answer + event.text };
    case "reset":
      // the text so far was the model thinking aloud before it used a tool, not the answer
      return { ...turn, answer: "" };
    case "step":
      return { ...turn, steps: [...turn.steps, event.step] };
    case "done":
      return { ...turn, answer: event.answer, progress: null, state: "answered" };
    case "error":
      return { ...turn, progress: null, state: "failed", errorCode: event.code, errorMessage: event.text };
    default:
      return turn;
  }
}

// The earlier answered questions sent along with a new one (at most the last four, as the API allows).
export const MAXIMUM_CONVERSATION_TURNS = 4;

export function conversationHistory(turns: ChatTurn[]) {
  return turns
    .filter((turn) => turn.state === "answered" && turn.answer.length > 0)
    .slice(-MAXIMUM_CONVERSATION_TURNS)
    .map((turn) => ({ question: turn.question, answer: turn.answer }));
}
