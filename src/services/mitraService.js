/**
 * Mobile service layer for invoking the `mitra` Supabase Edge Function.
 *
 * Uses the caller-provided existing authenticated Supabase client instance.
 * Never embeds API keys, service-role keys, client user IDs, or model overrides.
 */

import {
  MITRA_CLIENT_TIMEOUT_MS,
  MITRA_ERROR_CODES,
  extractSupabaseFunctionErrorDetails,
  normalizeMitraSuccessResponse,
  validateMitraMessage,
} from "../utils/mitraResponse.js";

export async function askMitraAssistant({
  message,
  language = "en",
  session,
  supabaseClient,
  isConfigured = true,
  timeoutMs = MITRA_CLIENT_TIMEOUT_MS,
}) {
  const validation = validateMitraMessage(message);
  if (!validation.valid) {
    return {
      ok: false,
      errorCode: validation.errorCode,
    };
  }

  if (!isConfigured || !supabaseClient) {
    return {
      ok: false,
      errorCode: MITRA_ERROR_CODES.NOT_CONFIGURED,
    };
  }

  if (!session?.user?.id || !session?.access_token) {
    return {
      ok: false,
      errorCode: MITRA_ERROR_CODES.UNAUTHENTICATED,
    };
  }

  const normalizedLanguage = language === "hi" ? "hi" : "en";
  const body = {
    message: validation.message,
    language: normalizedLanguage,
  };

  let timerId;
  const timeoutPromise = new Promise((resolve) => {
    timerId = setTimeout(() => {
      resolve({
        __timedOut: true,
      });
    }, timeoutMs);
  });

  try {
    const invokePromise = supabaseClient.functions
      .invoke("mitra", { body })
      .catch((thrown) => ({ data: null, error: thrown }));

    const result = await Promise.race([invokePromise, timeoutPromise]);

    if (result?.__timedOut) {
      return {
        ok: false,
        errorCode: MITRA_ERROR_CODES.TIMEOUT,
      };
    }

    if (result?.error) {
      const { errorCode, backendCode } = await extractSupabaseFunctionErrorDetails(result.error);
      return {
        ok: false,
        errorCode,
        backendCode,
      };
    }

    const normalized = normalizeMitraSuccessResponse(result?.data);
    if (!normalized.ok) {
      return {
        ok: false,
        errorCode: normalized.errorCode,
        backendCode: normalized.backendCode ?? null,
      };
    }

    return {
      ok: true,
      answer: normalized.answer,
      sources: normalized.sources,
      grounded: normalized.grounded,
    };
  } catch (err) {
    const { errorCode, backendCode } = await extractSupabaseFunctionErrorDetails(err);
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
