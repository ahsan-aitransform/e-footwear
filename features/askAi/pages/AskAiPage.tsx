"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Sparkles } from "lucide-react";
import { InlineNotice } from "@/components/feedback/InlineNotice";
import { LoadingIndicator } from "@/components/feedback/LoadingIndicator";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiQuery } from "@/lib/api/hooks/useApiQuery";
import { createClientTransactionId } from "@/lib/api/sendApiRequest";
import { streamApiRequest } from "@/lib/api/streamApiRequest";
import { ApiEndpoints } from "@/lib/constants/apiEndpoints";
import { ToneNames } from "@/lib/design/semanticTones";
import type { MessageKey } from "@/lib/i18n/messageKeys";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { AnswerMarkdown } from "../components/AnswerMarkdown";
import { HowIGotThis } from "../components/HowIGotThis";
import { applyAskAiEvent, conversationHistory } from "../logic/applyAskAiEvent";
import type { AskAiQuestionRequest, AskAiStatusResponse, AskAiStreamEvent, ChatTurn } from "../types";

const QUESTION_MINIMUM_LENGTH = 3;
const QUESTION_MAXIMUM_LENGTH = 500;

const SUGGESTION_KEYS: MessageKey[] = [
  "askAi.suggestion.bestSellers",
  "askAi.suggestion.storeComparison",
  "askAi.suggestion.lowStock",
  "askAi.suggestion.returns",
];

function ChatTurnView({ turn }: { turn: ChatTurn }) {
  const { translateMessage } = useTranslation();
  const errorText = turn.errorCode ? translateMessage(`askAi.error.${turn.errorCode}` as MessageKey) : turn.errorMessage;
  return (
    <li className="space-y-3">
      <div className="ms-auto w-fit max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground">
        <span className="sr-only">{translateMessage("askAi.you")}: </span>
        {turn.question}
      </div>
      <div className="space-y-3 rounded-2xl border bg-card px-4 py-3">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Sparkles aria-hidden className="size-3.5" />
          {translateMessage("askAi.assistant")}
        </p>
        {turn.answer.length > 0 && <AnswerMarkdown markdown={turn.answer} />}
        {turn.state === "asking" && turn.progress && (
          <p role="status" className="text-sm text-muted-foreground">
            {translateMessage(`askAi.progress.${turn.progress.code}` as MessageKey, { seconds: String(turn.progress.waitSeconds ?? "") })}
          </p>
        )}
        {turn.state === "asking" && !turn.progress && turn.answer.length === 0 && <LoadingIndicator />}
        {turn.state === "failed" && errorText && <InlineNotice tone={ToneNames.warning}>{errorText}</InlineNotice>}
        {turn.state === "stopped" && <p className="text-sm text-muted-foreground">{translateMessage("askAi.stopped")}</p>}
        <HowIGotThis steps={turn.steps} />
      </div>
    </li>
  );
}

// Ask AI (Dashboards > Ask AI): the person asks about the company's data in plain words. The API lets a language model read the company's
// sales, stock and purchases through read-only views limited to the person's stores, and streams the answer with the queries it ran.
export function AskAiPage() {
  const { translateMessage, languageCode } = useTranslation();
  const status = useApiQuery<AskAiStatusResponse>(ApiEndpoints.askAi.status);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [questionsAsked, setQuestionsAsked] = useState(0);
  const [validationMessage, setValidationMessage] = useState<string>();
  const abortControllerRef = useRef<AbortController | null>(null);
  const isAsking = turns.some((turn) => turn.state === "asking");

  // Leaving the screen stops an answer that is still coming.
  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const updateTurn = (turnId: string, change: (turn: ChatTurn) => ChatTurn) =>
    setTurns((current) => current.map((turn) => (turn.id === turnId ? change(turn) : turn)));

  async function ask(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < QUESTION_MINIMUM_LENGTH || trimmed.length > QUESTION_MAXIMUM_LENGTH) {
      setValidationMessage(translateMessage("askAi.questionLength"));
      return;
    }
    if (isAsking) return;
    setValidationMessage(undefined);
    const turnId = createClientTransactionId();
    const request: AskAiQuestionRequest = { question: trimmed, history: conversationHistory(turns), languageCode };
    setTurns((current) => [...current, { id: turnId, question: trimmed, answer: "", steps: [], progress: null, state: "asking" }]);
    setQuestion("");

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const result = await streamApiRequest<AskAiStreamEvent>(ApiEndpoints.askAi.questions, {
      body: request,
      signal: abortController.signal,
      onEvent: (event) => updateTurn(turnId, (turn) => applyAskAiEvent(turn, event)),
    });
    abortControllerRef.current = null;
    setQuestionsAsked((count) => count + 1);

    if (!result.ok) {
      updateTurn(turnId, (turn) =>
        result.kind === "aborted"
          ? { ...turn, state: "stopped", progress: null }
          : { ...turn, state: "failed", progress: null, errorMessage: result.problem.message },
      );
      return;
    }
    // The stream ended without a last event (connection dropped): say so instead of waiting for ever.
    updateTurn(turnId, (turn) => (turn.state === "asking" ? { ...turn, state: "failed", progress: null, errorCode: "FAILED" } : turn));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  function handleQuestionKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask(question);
    }
  }

  function handleNewChat() {
    abortControllerRef.current?.abort();
    setTurns([]);
    setValidationMessage(undefined);
  }

  if (status.status === "loading" && !status.data) return <LoadingIndicator />;
  const isConfigured = status.data?.isConfigured ?? false;
  const questionsLeft = status.data ? Math.max(0, status.data.questionsLeftThisHour - questionsAsked) : null;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title={translateMessage("navigation.item.askAi")}
        subtitle={translateMessage("askAi.subtitle")}
        actions={turns.length > 0 && <Button variant="outline" onClick={handleNewChat}>{translateMessage("askAi.newChat")}</Button>}
      />

      {status.data && !isConfigured && (
        <InlineNotice tone={ToneNames.warning}>
          {translateMessage("askAi.notConfigured.title")} {translateMessage("askAi.notConfigured.body")}
        </InlineNotice>
      )}

      {isConfigured && turns.length === 0 && (
        <section aria-labelledby="ask-ai-suggestions" className="space-y-2">
          <h2 id="ask-ai-suggestions" className="text-sm font-medium text-muted-foreground">{translateMessage("askAi.tryAsking")}</h2>
          <div className="flex flex-wrap gap-2">
            {SUGGESTION_KEYS.map((key) => (
              <Button key={key} type="button" variant="outline" size="sm" className="h-auto whitespace-normal py-1.5 text-start" onClick={() => void ask(translateMessage(key))}>
                {translateMessage(key)}
              </Button>
            ))}
          </div>
        </section>
      )}

      {turns.length > 0 && (
        <ol aria-label={translateMessage("askAi.chatLabel")} className="space-y-6">
          {turns.map((turn) => <ChatTurnView key={turn.id} turn={turn} />)}
        </ol>
      )}

      {isConfigured && (
        <form onSubmit={handleSubmit} className="sticky bottom-0 space-y-2 rounded-2xl border bg-background p-3 shadow-sm">
          <Label htmlFor="ask-ai-question" className="sr-only">{translateMessage("askAi.questionLabel")}</Label>
          <Textarea
            id="ask-ai-question"
            value={question}
            maxLength={QUESTION_MAXIMUM_LENGTH}
            placeholder={translateMessage("askAi.questionPlaceholder")}
            aria-describedby="ask-ai-question-hint"
            aria-invalid={validationMessage ? true : undefined}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleQuestionKeyDown}
            className="min-h-12 resize-none border-0 shadow-none focus-visible:ring-0"
          />
          {validationMessage && <p className="text-sm text-destructive">{validationMessage}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p id="ask-ai-question-hint" className="text-xs text-muted-foreground">
              {translateMessage("askAi.questionHint")}
              {questionsLeft !== null && <> · {translateMessage("askAi.questionsLeft", { count: String(questionsLeft) })}</>}
            </p>
            {isAsking ? (
              <Button type="button" variant="outline" onClick={() => abortControllerRef.current?.abort()}>{translateMessage("askAi.stop")}</Button>
            ) : (
              <Button type="submit" disabled={question.trim().length === 0}>{translateMessage("askAi.ask")}</Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{translateMessage("askAi.privacyNote", { model: status.data?.modelName ?? "" })}</p>
        </form>
      )}
    </div>
  );
}
