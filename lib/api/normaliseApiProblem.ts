import { getLanguageSnapshot } from "@/lib/i18n/languageStore";
import type { MessageKey } from "@/lib/i18n/messageKeys";
import { translateMessageForLanguage } from "@/lib/i18n/translateMessage";
import type { ApiFailureKind, ApiProblem, ApiProblemDetailsPayload } from "@/lib/types/apiProblem";

// An answer from the proxy in front of the API (500 to 504 with no problem details) means the API itself did not answer: the same as no
// connection. Every error the API writes has a JSON body.
function isUnansweredByApi(status: number, payload: unknown): boolean {
  return status >= 500 && status <= 504 && !isPayloadObject(payload);
}

export function failureKindForResponse(status: number, payload: unknown): ApiFailureKind {
  return isUnansweredByApi(status, payload) ? "offline" : failureKindForStatus(status);
}

export function failureKindForStatus(status: number): ApiFailureKind {
  switch (status) {
    case 0:
      return "offline";
    case 400:
    case 422:
      return "validation";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "notFound";
    case 409:
    case 423:
      return "conflict";
    case 429:
      return "rateLimited";
    default:
      return status >= 500 ? "serverError" : "unknown";
  }
}

// "Password" -> "password", "Items[0].UnitPrice" -> "items[0].unitPrice": the form field names are camelCase.
function toCamelCaseFieldName(serverFieldName: string): string {
  return serverFieldName
    .split(".")
    .map((segment) => (segment.length > 0 ? segment[0].toLowerCase() + segment.slice(1) : segment))
    .join(".");
}

function firstFieldErrorMessages(errors: Record<string, string[]> | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!errors) return result;
  for (const [fieldName, messages] of Object.entries(errors)) {
    if (Array.isArray(messages) && messages.length > 0) result[toCamelCaseFieldName(fieldName)] = String(messages[0]);
  }
  return result;
}

function isPayloadObject(value: unknown): value is ApiProblemDetailsPayload {
  return typeof value === "object" && value !== null;
}

// The server's sentences that say the same thing every time are shown in the person's language, found by their error code. Their English
// text here is the same as in the API (UserMessages). Every other "detail" is specific to what was being done and is shown as the server wrote it.
const TRANSLATED_ERROR_CODES = [
  "INTERNAL_SERVER_ERROR",
  "DATABASE_UNAVAILABLE",
  "DATABASE_OUT_OF_DATE",
  "CONCURRENT_UPDATE",
  "DATABASE_UNIQUE_VIOLATION",
  "DATABASE_FOREIGN_KEY_VIOLATION",
  "DATABASE_PERMISSION_DENIED",
  "TOO_MANY_REQUESTS",
] as const;

const REFERENCE_LENGTH = 8;
const FIELD_MESSAGES_SHOWN = 3;

// Database functions write their sentences without a capital letter or a full stop.
function asSentence(message: string): string {
  if (!/^[a-z]/.test(message)) return message;
  const capitalised = message[0].toUpperCase() + message.slice(1);
  return /[.!?]$/.test(capitalised) ? capitalised : `${capitalised}.`;
}

// "items[0].unitPrice" -> "Unit price (row 1)", for a message shown away from the field.
function readableFieldName(fieldName: string): string {
  const row = /\[(\d+)\]/.exec(fieldName);
  const last = fieldName.split(".").pop()?.replace(/\[\d+\]/g, "") ?? fieldName;
  const words = last.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  const name = words.charAt(0).toUpperCase() + words.slice(1);
  return row ? `${name} (${Number(row[1]) + 1})` : name;
}

function chooseMessage(status: number, payload: unknown, details: ApiProblemDetailsPayload, fieldMessages: Record<string, string>): string {
  const languageCode = getLanguageSnapshot();
  const translate = (key: MessageKey, parameters?: Record<string, string>) => translateMessageForLanguage(languageCode, key, parameters);
  if (status === 0 || isUnansweredByApi(status, payload)) return translate("errors.noConnectionToServer");

  // The code's own sentence is translated; a more specific detail sent with the same code is shown as it is.
  const translatedCode = TRANSLATED_ERROR_CODES.find((code) => code === details.errorCode);
  if (translatedCode && (!details.detail || details.detail === translateMessageForLanguage("en", `errors.code.${translatedCode}`)))
    return translate(`errors.code.${translatedCode}`);
  if (details.detail) return asSentence(details.detail);
  const fields = Object.entries(fieldMessages).slice(0, FIELD_MESSAGES_SHOWN).map(([field, message]) => `${readableFieldName(field)}: ${message}`);
  if (fields.length > 0) return `${translate("errors.checkFields")} ${fields.join(" ")}`;

  const kind = failureKindForStatus(status);
  if (kind === "unauthorized") return translate("errors.sessionEnded");
  if (kind === "offline" || kind === "aborted" || kind === "unknown") return translate("errors.somethingWentWrong");
  return translate(`errors.status.${kind}`);
}

// Turns whatever the server (or the network layer) answered into the one shape the screens use. The message is always a sentence a person can
// act on; a fault on the server also carries a short reference that finds its lines in the server log.
export function normaliseApiProblem(status: number, payload: unknown): ApiProblem {
  const details: ApiProblemDetailsPayload = isPayloadObject(payload) ? payload : {};
  const fieldErrorMessages = firstFieldErrorMessages(details.errors);
  const correlationId = details.correlationId ?? null;
  let message = chooseMessage(status, payload, details, fieldErrorMessages);
  if (status >= 500 && correlationId) {
    const reference = translateMessageForLanguage(getLanguageSnapshot(), "errors.reference", { reference: correlationId.slice(0, REFERENCE_LENGTH) });
    message = `${message} (${reference})`;
  }
  return { message, errorCode: details.errorCode ?? null, correlationId, fieldErrorMessages };
}
