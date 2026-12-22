/**
 * Mobile service for adding synthetic demo policies exclusively via the
 * server-side `create_synthetic_demo_policy` SECURITY DEFINER RPC.
 *
 * Clients never write directly to `public.policies` and never send
 * authoritative `user_id`, `premium_amount`, `status`, or `is_demo_data`.
 */

export const ALLOWED_POLICY_MODES = [
  "Yearly",
  "Half-Yearly",
  "Quarterly",
  "Monthly",
];
export const MIN_DEMO_SUM_ASSURED = 100000;
export const MAX_DEMO_SUM_ASSURED = 20000000;
export const MIN_DEMO_ENTRY_AGE = 18;
export const MAX_DEMO_ENTRY_AGE = 55;

export const POLICY_ADD_ERROR_CODES = {
  NOT_CONFIGURED: "NOT_CONFIGURED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  INVALID_INPUT: "INVALID_INPUT",
  LIMIT_REACHED: "LIMIT_REACHED",
  RPC_NOT_DEPLOYED: "RPC_NOT_DEPLOYED",
  FORBIDDEN: "FORBIDDEN",
  SERVER_ERROR: "SERVER_ERROR",
};

export function getModeDivisor(paymentMode) {
  switch (paymentMode) {
    case "Monthly":
      return 12;
    case "Quarterly":
      return 4;
    case "Half-Yearly":
      return 2;
    default:
      return 1;
  }
}

export function estimateDemoPremium({
  demoRate = 48,
  sumAssured = 500000,
  paymentMode = "Yearly",
  entryAge = 30,
} = {}) {
  const rate = Number(demoRate) > 0 ? Number(demoRate) : 48;
  const cover = Number(sumAssured);
  const age = Math.min(MAX_DEMO_ENTRY_AGE, Math.max(MIN_DEMO_ENTRY_AGE, Math.round(Number(entryAge) || 30)));
  if (!Number.isFinite(cover) || cover <= 0) return 0;

  const annual = (cover / 1000) * rate * (1 + (age - 25) * 0.035);
  const divisor = getModeDivisor(paymentMode);
  return Math.max(100, Math.round(annual / divisor));
}

export function validateCreateDemoPolicyInput({
  planId,
  sumAssured,
  paymentMode = "Yearly",
  entryAge = 30,
} = {}) {
  const cleanPlanId = typeof planId === "string" ? planId.trim() : "";
  if (!cleanPlanId) {
    return { valid: false, errorCode: POLICY_ADD_ERROR_CODES.INVALID_INPUT };
  }

  const cleanCover = Number(sumAssured);
  if (
    !Number.isFinite(cleanCover) ||
    cleanCover < MIN_DEMO_SUM_ASSURED ||
    cleanCover > MAX_DEMO_SUM_ASSURED
  ) {
    return { valid: false, errorCode: POLICY_ADD_ERROR_CODES.INVALID_INPUT };
  }

  const cleanMode = typeof paymentMode === "string" ? paymentMode.trim() : "";
  if (!ALLOWED_POLICY_MODES.includes(cleanMode)) {
    return { valid: false, errorCode: POLICY_ADD_ERROR_CODES.INVALID_INPUT };
  }

  const cleanAge = Math.round(Number(entryAge));
  if (
    !Number.isFinite(cleanAge) ||
    cleanAge < MIN_DEMO_ENTRY_AGE ||
    cleanAge > MAX_DEMO_ENTRY_AGE
  ) {
    return { valid: false, errorCode: POLICY_ADD_ERROR_CODES.INVALID_INPUT };
  }

  return {
    valid: true,
    errorCode: null,
    planId: cleanPlanId,
    sumAssured: Math.round(cleanCover),
    paymentMode: cleanMode,
    entryAge: cleanAge,
  };
}

function mapRpcErrorCode(error) {
  const code = String(error?.code || "").toUpperCase();
  const msg = String(error?.message || "").toLowerCase();

  if (
    code === "PGRST202" ||
    code === "42883" ||
    msg.includes("could not find the function") ||
    (msg.includes("create_synthetic_demo_policy") && msg.includes("does not exist"))
  ) {
    return POLICY_ADD_ERROR_CODES.RPC_NOT_DEPLOYED;
  }
  if (code === "42501" || msg.includes("authentication required")) {
    return POLICY_ADD_ERROR_CODES.FORBIDDEN;
  }
  if (code === "23514" || msg.includes("maximum synthetic policy limit")) {
    return POLICY_ADD_ERROR_CODES.LIMIT_REACHED;
  }
  if (code === "22023") {
    return POLICY_ADD_ERROR_CODES.INVALID_INPUT;
  }
  return POLICY_ADD_ERROR_CODES.SERVER_ERROR;
}

export async function createSyntheticDemoPolicy({
  planId,
  sumAssured,
  paymentMode = "Yearly",
  entryAge = 30,
  session,
  supabaseClient,
  isConfigured = true,
}) {
  const validation = validateCreateDemoPolicyInput({
    planId,
    sumAssured,
    paymentMode,
    entryAge,
  });
  if (!validation.valid) {
    return { ok: false, errorCode: validation.errorCode };
  }

  if (!isConfigured || !supabaseClient) {
    return { ok: false, errorCode: POLICY_ADD_ERROR_CODES.NOT_CONFIGURED };
  }

  if (!session?.user?.id || !session?.access_token) {
    return { ok: false, errorCode: POLICY_ADD_ERROR_CODES.UNAUTHENTICATED };
  }

  try {
    const res = await supabaseClient.rpc("create_synthetic_demo_policy", {
      p_plan_id: validation.planId,
      p_sum_assured: validation.sumAssured,
      p_payment_mode: validation.paymentMode,
      p_entry_age: validation.entryAge,
    });

    if (res?.error) {
      return { ok: false, errorCode: mapRpcErrorCode(res.error) };
    }

    const row = Array.isArray(res?.data) ? res.data[0] : res?.data;
    if (!row || typeof row.id !== "string" || typeof row.synthetic_policy_no !== "string") {
      return { ok: false, errorCode: POLICY_ADD_ERROR_CODES.SERVER_ERROR };
    }

    return { ok: true, policy: row };
  } catch (err) {
    return { ok: false, errorCode: mapRpcErrorCode(err) };
  }
}
