// A signed-in POST whose answer streams in as newline-delimited JSON (one object per line), for screens that show progress while the server
// works (Ask AI). Like apiRequest it never throws and adds the token and the selected store; an error status before the stream starts
// comes back as the usual ApiFailure, and a 401 ends the session.
//
//   const result = await streamApiRequest<AskAiStreamEvent>(ApiEndpoints.askAi.questions, { body, signal, onEvent: (event) => ... });
import { API_BASE_PATH } from "@/lib/constants/apiEndpoints";
import {
  BEARER_AUTHENTICATION_SCHEME,
  HttpHeaderNames,
  JSON_MEDIA_TYPE,
  NEWLINE_DELIMITED_JSON_MEDIA_TYPE,
} from "@/lib/constants/httpHeaders";
import { getSelectedStoreIdSnapshot } from "@/lib/session/selectedStoreStore";
import { getSessionSnapshot, handleServerRefusedSession, initializeSession } from "@/lib/session/sessionStore";
import type { ApiResult } from "./apiResult";
import { failureKindForResponse, normaliseApiProblem } from "./normaliseApiProblem";

export type StreamApiRequestOptions<TEvent> = {
  body: unknown;
  signal?: AbortSignal;
  // Called once per line, in order, as soon as the line has arrived.
  onEvent: (event: TEvent) => void;
};

const aborted = (): ApiResult<void> => ({ ok: false, status: 0, kind: "aborted", problem: normaliseApiProblem(0, null) });
const offline = (): ApiResult<void> => ({ ok: false, status: 0, kind: "offline", problem: normaliseApiProblem(0, null) });

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

// Splits what has arrived into whole lines; the unfinished last line waits for the next piece.
export function takeCompleteLines(buffer: string): { lines: string[]; rest: string } {
  const parts = buffer.split("\n");
  const rest = parts.pop() ?? "";
  return { lines: parts.map((line) => line.trim()).filter((line) => line.length > 0), rest };
}

export async function streamApiRequest<TEvent>(path: string, options: StreamApiRequestOptions<TEvent>): Promise<ApiResult<void>> {
  await initializeSession();
  if (options.signal?.aborted) return aborted();
  const state = getSessionSnapshot();
  const accessToken = state.phase === "authenticated" ? state.storedSession.accessToken : null;

  const headers: Record<string, string> = {
    [HttpHeaderNames.accept]: `${NEWLINE_DELIMITED_JSON_MEDIA_TYPE}, ${JSON_MEDIA_TYPE}`,
    [HttpHeaderNames.contentType]: JSON_MEDIA_TYPE,
  };
  if (accessToken) headers[HttpHeaderNames.authorization] = `${BEARER_AUTHENTICATION_SCHEME} ${accessToken}`;
  const selectedStoreId = getSelectedStoreIdSnapshot();
  if (selectedStoreId) headers[HttpHeaderNames.selectedStoreId] = selectedStoreId;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(options.body),
      cache: "no-store",
      signal: options.signal,
    });
  } catch (error) {
    return isAbortError(error) ? aborted() : offline();
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      const text = await response.text();
      payload = text.length > 0 ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (response.status === 401 && accessToken) await handleServerRefusedSession();
    return {
      ok: false,
      status: response.status,
      kind: failureKindForResponse(response.status, payload),
      problem: normaliseApiProblem(response.status, payload),
    };
  }

  const handleLine = (line: string) => {
    try {
      options.onEvent(JSON.parse(line) as TEvent);
    } catch {
      // a line that is not JSON (a proxy's keep-alive, for example) is skipped
    }
  };
  try {
    if (!response.body) {
      for (const line of takeCompleteLines(`${await response.text()}\n`).lines) handleLine(line);
      return { ok: true, status: response.status, data: undefined };
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const { lines, rest } = takeCompleteLines(done ? `${buffer}\n` : buffer);
      buffer = rest;
      for (const line of lines) handleLine(line);
      if (done) break;
    }
    return { ok: true, status: response.status, data: undefined };
  } catch (error) {
    return isAbortError(error) || options.signal?.aborted ? aborted() : offline();
  }
}
