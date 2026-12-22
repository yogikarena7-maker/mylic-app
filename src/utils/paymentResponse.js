/**
 * Pure validation, idempotency helpers, response normalization, and receipt
 * resolution helpers for the MyLIC `pay` Edge Function.
 *
 * Intentionally free of React Native / Expo imports so payment logic can be
 * unit-tested deterministically under Node.
 */

export const PAYMENT_MODE_SIMULATED = "simulated_demo";
export const PAYMENT_CLIENT_TIMEOUT_MS = 20000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;

export const PAYMENT_ERROR_CODES = {
  NOT_CONFIGURED: "NOT_CONFIGURED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  FORBIDDEN: "FORBIDDEN",
  INVALID_INPUT: "INVALID_INPUT",
  IDEMPOTENCY_CONFLICT: "IDEMPOTENCY_CONFLICT",
  ALREADY_PAID_UP: "ALREADY_PAID_UP",
  TIMEOUT: "TIMEOUT",
  NETWORK_ERROR: "NETWORK_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  SERVER_ERROR: "SERVER_ERROR",
  INVALID_RESPONSE: "INVALID_RESPONSE",
};

export function generateIdempotencyKey(policyId = "") {
  const shortPolicy =
    String(policyId)
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 8) || "policy";
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  return `mylic-pay-${shortPolicy}-${ts}-${rand}`;
}

export function buildPendingAttemptKey(policy) {
  if (!policy?.id) return null;
  const paidCount = Number(policy.premiums_paid ?? 0);
  return `${policy.id}:${Number.isFinite(paidCount) ? paidCount : 0}`;
}

export function validatePayRequest({ policyId, idempotencyKey }) {
  const cleanPolicyId = typeof policyId === "string" ? policyId.trim() : "";
  if (!UUID_PATTERN.test(cleanPolicyId)) {
    return {
      valid: false,
      errorCode: PAYMENT_ERROR_CODES.INVALID_INPUT,
      policyId: cleanPolicyId,
      idempotencyKey: "",
    };
  }

  const cleanKey =
    typeof idempotencyKey === "string" ? idempotencyKey.trim() : "";
  if (!IDEMPOTENCY_KEY_PATTERN.test(cleanKey)) {
    return {
      valid: false,
      errorCode: PAYMENT_ERROR_CODES.INVALID_INPUT,
      policyId: cleanPolicyId,
      idempotencyKey: cleanKey,
    };
  }

  return {
    valid: true,
    errorCode: null,
    policyId: cleanPolicyId,
    idempotencyKey: cleanKey,
  };
}

export function mapPayBackendErrorCode(backendCode, status) {
  const code = String(backendCode || "").toUpperCase();
  const httpStatus = Number(status);

  if (code === "UNAUTHORIZED" || httpStatus === 401) {
    return PAYMENT_ERROR_CODES.SESSION_EXPIRED;
  }
  if (code === "FORBIDDEN" || httpStatus === 403) {
    return PAYMENT_ERROR_CODES.FORBIDDEN;
  }
  if (code === "POLICY_ALREADY_PAID_UP") {
    return PAYMENT_ERROR_CODES.ALREADY_PAID_UP;
  }
  if (code === "IDEMPOTENCY_CONFLICT") {
    return PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT;
  }
  if (httpStatus === 409) {
    return PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT;
  }
  if (
    code === "INVALID_POLICY_ID" ||
    code === "UNSUPPORTED_PAYMENT_MODE" ||
    code === "UNSUPPORTED_CURRENCY" ||
    code === "INVALID_IDEMPOTENCY_KEY" ||
    code === "INVALID_PAYMENT_REQUEST" ||
    code === "INVALID_POLICY_PREMIUM" ||
    code === "FORBIDDEN_PARAMETER" ||
    code === "INVALID_JSON" ||
    code === "INVALID_PAYLOAD" ||
    code === "INVALID_BODY" ||
    code === "PAYLOAD_TOO_LARGE" ||
    httpStatus === 400
  ) {
    return PAYMENT_ERROR_CODES.INVALID_INPUT;
  }
  if (
    code === "AUTH_TIMEOUT" ||
    code === "POLICY_LOOKUP_TIMEOUT" ||
    code === "PAYMENT_TIMEOUT"
  ) {
    return PAYMENT_ERROR_CODES.TIMEOUT;
  }
  if (
    code === "SERVICE_UNAVAILABLE" ||
    code === "POLICY_VERIFICATION_FAILED" ||
    code === "PAYMENT_RPC_FAILED" ||
    code === "INVALID_RPC_RESPONSE" ||
    httpStatus === 503
  ) {
    return PAYMENT_ERROR_CODES.SERVICE_UNAVAILABLE;
  }
  if (httpStatus >= 500) {
    return PAYMENT_ERROR_CODES.SERVER_ERROR;
  }

  return PAYMENT_ERROR_CODES.SERVER_ERROR;
}

export function normalizePaySuccessResponse(rawData) {
  let payload = rawData;

  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return { ok: false, errorCode: PAYMENT_ERROR_CODES.INVALID_RESPONSE };
    }
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, errorCode: PAYMENT_ERROR_CODES.INVALID_RESPONSE };
  }

  if (payload.success === false) {
    const backendCode =
      typeof payload.error?.code === "string"
        ? payload.error.code.toUpperCase()
        : "";
    return {
      ok: false,
      errorCode: mapPayBackendErrorCode(backendCode, 400),
      backendCode: backendCode || null,
    };
  }

  const p = payload.payment;
  if (
    payload.success !== true ||
    !p ||
    typeof p !== "object" ||
    typeof p.payment_id !== "string" ||
    typeof p.policy_id !== "string" ||
    typeof p.reference_id !== "string" ||
    typeof p.status !== "string"
  ) {
    return { ok: false, errorCode: PAYMENT_ERROR_CODES.INVALID_RESPONSE };
  }

  return {
    ok: true,
    payment: {
      payment_id: p.payment_id,
      policy_id: p.policy_id,
      amount: Number(p.amount),
      currency: typeof p.currency === "string" ? p.currency : "INR",
      mode: typeof p.mode === "string" ? p.mode : PAYMENT_MODE_SIMULATED,
      reference_id: p.reference_id,
      status: p.status,
      premiums_paid: Number(p.premiums_paid),
      next_due_date: typeof p.next_due_date === "string" ? p.next_due_date : "",
      is_duplicate: Boolean(p.is_duplicate),
    },
  };
}

export async function extractPaymentFunctionErrorDetails(error) {
  if (!error) {
    return { errorCode: PAYMENT_ERROR_CODES.SERVER_ERROR, backendCode: null };
  }

  const name = String(error.name || "");
  const message = String(error.message || "").toLowerCase();

  if (
    error.code === PAYMENT_ERROR_CODES.TIMEOUT ||
    name === "AbortError" ||
    message.includes("timed out") ||
    message.includes("timeout")
  ) {
    return {
      errorCode: PAYMENT_ERROR_CODES.TIMEOUT,
      backendCode: error.code || null,
    };
  }

  if (
    name === "FunctionsFetchError" ||
    message.includes("network request failed") ||
    message.includes("failed to fetch") ||
    message.includes("failed to send a request")
  ) {
    return {
      errorCode: PAYMENT_ERROR_CODES.NETWORK_ERROR,
      backendCode: name,
    };
  }

  const status =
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
      // Fall back to status classification when error payload is unreadable
    }
  }

  if (status === null && name === "FunctionsRelayError") {
    return {
      errorCode: PAYMENT_ERROR_CODES.SERVICE_UNAVAILABLE,
      backendCode: name,
    };
  }

  return {
    errorCode: mapPayBackendErrorCode(backendCode, status ?? 500),
    backendCode: backendCode || (status !== null ? `HTTP_${status}` : null),
  };
}

function normalizePaymentRowFromResult(paymentResult, recordedAtFallback) {
  if (!paymentResult || typeof paymentResult !== "object") return null;
  return {
    id: paymentResult.payment_id || paymentResult.id || null,
    policy_id: paymentResult.policy_id,
    amount: paymentResult.amount,
    currency: paymentResult.currency || "INR",
    mode: paymentResult.mode || PAYMENT_MODE_SIMULATED,
    reference_id: paymentResult.reference_id,
    status: paymentResult.status || "simulated_success",
    paid_at:
      paymentResult.paid_at ||
      recordedAtFallback ||
      new Date().toISOString().slice(0, 10),
  };
}

/**
 * Resolves the exact payment record for the receipt modal.
 * When `paymentId` or `fallbackPayment` is provided from a checkout response,
 * strictly matches that payment rather than assuming `payments[0]`.
 */
export function resolveReceiptPayment({
  payments = [],
  paymentId = null,
  fallbackPayment = null,
  recordedAtFallback = null,
} = {}) {
  const list = Array.isArray(payments) ? payments : [];

  if (paymentId) {
    const exactMatch = list.find((row) => row && row.id === paymentId);
    if (exactMatch) return exactMatch;

    if (fallbackPayment) {
      const refMatch = fallbackPayment.reference_id
        ? list.find((row) => row && row.reference_id === fallbackPayment.reference_id)
        : null;
      if (refMatch) return refMatch;
      return normalizePaymentRowFromResult(fallbackPayment, recordedAtFallback);
    }

    return null;
  }

  if (fallbackPayment) {
    const idToFind = fallbackPayment.payment_id || fallbackPayment.id || null;
    if (idToFind) {
      const match = list.find((row) => row && row.id === idToFind);
      if (match) return match;
    }
    if (fallbackPayment.reference_id) {
      const refMatch = list.find(
        (row) => row && row.reference_id === fallbackPayment.reference_id
      );
      if (refMatch) return refMatch;
    }
    return normalizePaymentRowFromResult(fallbackPayment, recordedAtFallback);
  }

  return list[0] || null;
}
