// Ask AI types, mirroring the C# records of EFootwear.BLL.AskAi.Contracts.

export type AskAiStatusResponse = { isConfigured: boolean; modelName: string; questionsLeftThisHour: number };

export type AskAiConversationTurn = { question: string; answer: string };

export type AskAiQuestionRequest = { question: string; history: AskAiConversationTurn[]; languageCode: string };

export type AskAiResultPreview = { columns: string[]; rows: (string | number | boolean | null)[][] };

export type AskAiStepResponse = {
  tool: string;
  tableName?: string;
  sql?: string;
  succeeded: boolean;
  rowCount?: number;
  durationMilliseconds: number;
  errorMessage?: string;
  preview?: AskAiResultPreview;
};

// AskAiProgressCodes in the API.
export type AskAiProgressCode = "THINKING" | "READING_TABLE" | "RUNNING_QUERY" | "WAITING_FOR_PROVIDER_LIMIT";

// AskAiStreamErrorCodes in the API.
export type AskAiStreamErrorCode = "PROVIDER_LIMIT_REACHED" | "CONFIGURATION_PROBLEM" | "TOO_MANY_STEPS" | "FAILED";

// One line of the streamed answer (AskAiStreamEvent in the API). The last one is "done" or "error".
export type AskAiStreamEvent =
  | { type: "status"; code: AskAiProgressCode; waitSeconds?: number }
  | { type: "text"; text: string }
  | { type: "reset" }
  | { type: "step"; step: AskAiStepResponse }
  | { type: "done"; answer: string; totalTokens?: number }
  | { type: "error"; code: AskAiStreamErrorCode; text?: string };

export type ChatTurnState = "asking" | "answered" | "failed" | "stopped";

// One question of the chat on the screen, with its answer as far as it has arrived.
export type ChatTurn = {
  id: string;
  question: string;
  answer: string;
  steps: AskAiStepResponse[];
  progress: { code: AskAiProgressCode; waitSeconds?: number } | null;
  state: ChatTurnState;
  // A ready sentence from the server (HTTP problem) or, for a stream error, its code (translated on screen) and English text.
  errorMessage?: string;
  errorCode?: AskAiStreamErrorCode;
};
