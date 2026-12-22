/**
 * Pure input validation, response normalization, source sanitization, and
 * Supabase Edge Function error mapping for Mitra AI.
 *
 * Intentionally free of React Native / Expo imports so mobile logic can be
 * unit-tested deterministically under Node.
 */

export const MAX_MITRA_MESSAGE_LENGTH = 2000;
export const MITRA_CLIENT_TIMEOUT_MS = 30000;

export const MITRA_ERROR_CODES = {
  EMPTY_MESSAGE: "EMPTY_MESSAGE",
  MESSAGE_TOO_LONG: "MESSAGE_TOO_LONG",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  FORBIDDEN: "FORBIDDEN",
  INVALID_INPUT: "INVALID_INPUT",
  RATE_LIMITED: "RATE_LIMITED",
  TIMEOUT: "TIMEOUT",
  NETWORK_ERROR: "NETWORK_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  SERVER_ERROR: "SERVER_ERROR",
  INVALID_RESPONSE: "INVALID_RESPONSE",
  NOT_CONFIGURED: "NOT_CONFIGURED",
};

export function validateMitraMessage(rawMessage) {
  if (typeof rawMessage !== "string") {
    return { valid: false, errorCode: MITRA_ERROR_CODES.EMPTY_MESSAGE, message: "" };
  }

  const trimmed = rawMessage.trim();
  if (trimmed.length === 0) {
    return { valid: false, errorCode: MITRA_ERROR_CODES.EMPTY_MESSAGE, message: "" };
  }

  if (trimmed.length > MAX_MITRA_MESSAGE_LENGTH) {
    return {
      valid: false,
      errorCode: MITRA_ERROR_CODES.MESSAGE_TOO_LONG,
      message: trimmed,
    };
  }

  return { valid: true, errorCode: null, message: trimmed };
}

export function sanitizeSourceUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeMitraSources(rawSources) {
  if (!Array.isArray(rawSources)) return [];

  const seen = new Set();
  const normalized = [];

  for (let i = 0; i < rawSources.length; i++) {
    const item = rawSources[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;

    const titleRaw =
      typeof item.title === "string"
        ? item.title
        : typeof item.name === "string"
          ? item.name
          : "";
    const title = titleRaw.trim();
    if (!title) continue;

    const sourceUrl = sanitizeSourceUrl(item.source_url ?? item.url ?? null);
    const category =
      typeof item.category === "string" && item.category.trim().length > 0
        ? item.category.trim()
        : "reference";
    const verificationStatus =
      typeof item.verification_status === "string" &&
        item.verification_status.trim().length > 0
        ? item.verification_status.trim()
        : null;
    const language =
      item.language === "en" || item.language === "hi" || item.language === "bilingual"
        ? item.language
        : null;

    const dedupeKey = `${title}::${sourceUrl ?? ""}::${category}::${verificationStatus ?? ""}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    normalized.push({
      id: `src-${normalized.length}-${title.slice(0, 24).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title,
      source_url: sourceUrl,
      category,
      verification_status: verificationStatus,
      language,
    });
  }

  return normalized;
}

export function normalizeMitraSuccessResponse(rawData) {
  let payload = rawData;

  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return { ok: false, errorCode: MITRA_ERROR_CODES.INVALID_RESPONSE };
    }
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, errorCode: MITRA_ERROR_CODES.INVALID_RESPONSE };
  }

  if (payload.success === false) {
    const backendCode =
      typeof payload.error?.code === "string" ? payload.error.code.toUpperCase() : "";
    return {
      ok: false,
      errorCode: mapBackendErrorCode(backendCode, 400),
      backendCode: backendCode || null,
    };
  }

  if (payload.success !== true) {
    return { ok: false, errorCode: MITRA_ERROR_CODES.INVALID_RESPONSE };
  }

  if (typeof payload.answer !== "string" || payload.answer.trim().length === 0) {
    return { ok: false, errorCode: MITRA_ERROR_CODES.INVALID_RESPONSE };
  }

  const sources = normalizeMitraSources(payload.sources);
  // Never report grounded=true if zero valid sources were returned.
  const grounded = payload.grounded === true && sources.length > 0;

  return {
    ok: true,
    answer: payload.answer.trim(),
    sources,
    grounded,
  };
}

export function mapBackendErrorCode(backendCode, status) {
  const code = String(backendCode || "").toUpperCase();
  const httpStatus = Number(status);

  if (code === "UNAUTHORIZED" || httpStatus === 401) {
    return MITRA_ERROR_CODES.SESSION_EXPIRED;
  }
  if (code === "FORBIDDEN" || httpStatus === 403) {
    return MITRA_ERROR_CODES.FORBIDDEN;
  }
  if (
    code === "EMPTY_MESSAGE" ||
    code === "INVALID_MESSAGE" ||
    code === "INVALID_JSON" ||
    code === "INVALID_PAYLOAD" ||
    code === "FORBIDDEN_PARAMETER" ||
    code === "PAYLOAD_TOO_LARGE"
  ) {
    return MITRA_ERROR_CODES.INVALID_INPUT;
  }
  if (code === "MESSAGE_TOO_LONG") {
    return MITRA_ERROR_CODES.MESSAGE_TOO_LONG;
  }
  if (httpStatus === 400) {
    return MITRA_ERROR_CODES.INVALID_INPUT;
  }
  if (code === "RATE_LIMITED" || httpStatus === 429) {
    return MITRA_ERROR_CODES.RATE_LIMITED;
  }
  if (
    code === "EMBEDDING_TIMEOUT" ||
    code === "RETRIEVAL_TIMEOUT" ||
    code === "GENERATION_TIMEOUT" ||
    code === "AUTH_TIMEOUT" ||
    code === "POLICY_CONTEXT_TIMEOUT"
  ) {
    return MITRA_ERROR_CODES.TIMEOUT;
  }
  if (
    code === "RAG_NOT_READY" ||
    code === "RAG_RETRIEVAL_FAILED" ||
    code === "SERVICE_UNAVAILABLE" ||
    code === "EMBEDDING_UNAVAILABLE" ||
    code === "GENERATION_UNAVAILABLE" ||
    httpStatus === 503
  ) {
    return MITRA_ERROR_CODES.SERVICE_UNAVAILABLE;
  }
  if (httpStatus >= 500) {
    return MITRA_ERROR_CODES.SERVER_ERROR;
  }

  return MITRA_ERROR_CODES.SERVER_ERROR;
}

export async function extractSupabaseFunctionError(error) {
  const details = await extractSupabaseFunctionErrorDetails(error);
  return details.errorCode;
}

export async function extractSupabaseFunctionErrorDetails(error) {
  if (!error) {
    return { errorCode: MITRA_ERROR_CODES.SERVER_ERROR, backendCode: null };
  }

  const name = String(error.name || "");
  const message = String(error.message || "").toLowerCase();

  if (
    error.code === MITRA_ERROR_CODES.TIMEOUT ||
    name === "AbortError" ||
    message.includes("timed out") ||
    message.includes("timeout")
  ) {
    return { errorCode: MITRA_ERROR_CODES.TIMEOUT, backendCode: error.code || null };
  }

  if (
    name === "FunctionsFetchError" ||
    message.includes("network request failed") ||
    message.includes("failed to fetch") ||
    message.includes("failed to send a request")
  ) {
    return { errorCode: MITRA_ERROR_CODES.NETWORK_ERROR, backendCode: name };
  }

  let status =
    typeof error.status === "number"
      ? error.status
      : typeof error.context?.status === "number"
        ? error.context.status
        : null;
  let backendCode = typeof error.code === "string" ? error.code : "";

  if (error.context && typeof error.context === "object") {
    try {
      const ctx =
        typeof error.context.clone === "function"
          ? error.context.clone()
          : error.context;
      if (typeof ctx.json === "function") {
        const parsed = await ctx.json();
        if (parsed && typeof parsed === "object") {
          backendCode = parsed.error?.code ?? parsed.code ?? backendCode;
        }
      } else if (ctx.error?.code) {
        backendCode = ctx.error.code;
      }
    } catch {
      // Safe fallback to status/message classification when error context is unreadable
    }
  }

  if (status === null && name === "FunctionsRelayError") {
    return { errorCode: MITRA_ERROR_CODES.SERVICE_UNAVAILABLE, backendCode: name };
  }

  return {
    errorCode: mapBackendErrorCode(backendCode, status ?? 500),
    backendCode: backendCode || (status !== null ? `HTTP_${status}` : null),
  };
}
