/**
 * Mobile service layer for invoking the `pay` Supabase Edge Function
 * (`simulated_demo` mode only).
 *
 * Uses the caller-provided authenticated Supabase client instance.
 * Never embeds service-role keys, client user IDs, or untrusted payment amounts.
 */

import {
  PAYMENT_CLIENT_TIMEOUT_MS,
  PAYMENT_ERROR_CODES,
  PAYMENT_MODE_SIMULATED,
  extractPaymentFunctionErrorDetails,
  normalizePaySuccessResponse,
  validatePayRequest,
} from "../utils/paymentResponse.js";

export async function submitSimulatedDemoPayment({
  policyId,
  idempotencyKey,
  session,
  supabaseClient,
  isConfigured = true,
  timeoutMs = PAYMENT_CLIENT_TIMEOUT_MS,
}) {
  const validation = validatePayRequest({ policyId, idempotencyKey });
  if (!validation.valid) {
    return {
      ok: false,
      errorCode: validation.errorCode,
      backendCode: null,
    };
  }

  if (!isConfigured || !supabaseClient) {
    return {
      ok: false,
      errorCode: PAYMENT_ERROR_CODES.NOT_CONFIGURED,
      backendCode: null,
    };
  }

  if (!session?.user?.id || !session?.access_token) {
    return {
      ok: false,
      errorCode: PAYMENT_ERROR_CODES.UNAUTHENTICATED,
      backendCode: null,
    };
  }

  const body = {
    policy_id: validation.policyId,
    mode: PAYMENT_MODE_SIMULATED,
    currency: "INR",
    idempotency_key: validation.idempotencyKey,
  };

  let timerId;
  const timeoutPromise = new Promise((resolve) => {
    timerId = setTimeout(() => {
      resolve({ __timedOut: true });
    }, timeoutMs);
  });

  try {
    const invokePromise = supabaseClient.functions
      .invoke("pay", { body })
      .catch((thrown) => ({ data: null, error: thrown }));

    const result = await Promise.race([invokePromise, timeoutPromise]);

    if (result?.__timedOut) {
      return {
        ok: false,
        errorCode: PAYMENT_ERROR_CODES.TIMEOUT,
        backendCode: "CLIENT_TIMEOUT",
      };
    }

    if (result?.error) {
      const { errorCode, backendCode } =
        await extractPaymentFunctionErrorDetails(result.error);
      return {
        ok: false,
        errorCode,
        backendCode,
      };
    }

    const normalized = normalizePaySuccessResponse(result?.data);
    if (!normalized.ok) {
      return {
        ok: false,
        errorCode: normalized.errorCode,
        backendCode: normalized.backendCode ?? null,
      };
    }

    return {
      ok: true,
      payment: normalized.payment,
    };
  } catch (err) {
    const { errorCode, backendCode } =
      await extractPaymentFunctionErrorDetails(err);
    return {
      ok: false,
      errorCode,
      backendCode,
    };
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

export async function fetchPaymentByIdempotencyKey({
  idempotencyKey,
  userId,
  supabaseClient,
  isConfigured = true,
}) {
  if (!isConfigured || !supabaseClient || !userId || !idempotencyKey) {
    return { payment: null, error: null };
  }

  try {
    const res = await supabaseClient
      .from("payments")
      .select(
        "id, user_id, policy_id, amount, currency, mode, idempotency_key, reference_id, status, is_demo_data, paid_at"
      )
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .limit(1);

    if (res?.error) {
      return { payment: null, error: res.error };
    }

    const row = Array.isArray(res?.data) ? res.data[0] || null : null;
    return { payment: row, error: null };
  } catch (err) {
    return { payment: null, error: err };
  }
}
