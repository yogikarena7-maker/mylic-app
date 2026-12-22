/**
 * Core TypeScript request handler for the MyLIC `pay` Supabase Edge Function.
 *
 * Implements server-verified `simulated_demo` payments ONLY:
 * - Authenticates caller via Supabase Auth JWT (`getUser`), ignoring any client user_id.
 * - Rejects untrusted amount / status / reference / Razorpay overrides from clients.
 * - Verifies target policy ownership and authoritative premium_amount via a
 *   caller-scoped Supabase client before invoking `record_verified_demo_payment`.
 * - Preserves `record_verified_demo_payment` as the final atomic database authority.
 */

export const ALLOWED_PAYMENT_MODE = "simulated_demo";
export const ALLOWED_CURRENCY = "INR";
export const MAX_RAW_BODY_BYTES = 16384;
export const MIN_IDEMPOTENCY_KEY_LENGTH = 8;
export const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

export const PAY_STAGE_TIMEOUTS_MS = {
  auth: 4000,
  policyVerification: 4000,
  paymentRpc: 8000,
  totalBudget: 18000,
} as const;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;

const FORBIDDEN_CLIENT_OVERRIDE_KEYS = new Set([
  "user_id",
  "p_user_id",
  "expected_amount",
  "p_expected_amount",
  "amount",
  "p_amount",
  "status",
  "reference_id",
  "signature_verified",
  "p_signature_verified",
  "order_id",
  "p_order_id",
  "razorpay_payment_id",
  "razorpay_order_id",
  "razorpay_signature",
  "is_demo_data",
  "paid_at",
]);

export interface PayPaymentResult {
  payment_id: string;
  policy_id: string;
  amount: number;
  currency: string;
  mode: string;
  reference_id: string;
  status: string;
  premiums_paid: number;
  next_due_date: string;
  is_duplicate: boolean;
}

export interface PaySuccessResponse {
  success: true;
  payment: PayPaymentResult;
}

export interface PayErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export interface PolicyVerificationRow {
  id?: unknown;
  user_id?: unknown;
  plan_name?: unknown;
  synthetic_policy_no?: unknown;
  premium_amount?: unknown;
  currency?: unknown;
  payment_mode?: unknown;
  next_due_date?: unknown;
  premiums_paid?: unknown;
  total_premiums?: unknown;
  status?: unknown;
}

export interface RpcPaymentRow {
  payment_id?: unknown;
  policy_id?: unknown;
  amount?: unknown;
  currency?: unknown;
  mode?: unknown;
  reference_id?: unknown;
  status?: unknown;
  premiums_paid?: unknown;
  next_due_date?: unknown;
  is_duplicate?: unknown;
}

export interface SupabaseAuthResult {
  data: { user: { id: string } | null };
  error: { message?: string; status?: number } | null;
}

export interface SupabaseQueryResult<T> {
  data: T[] | null;
  error: { message?: string; code?: string; status?: number } | null;
}

export interface SupabaseRpcResult<T> {
  data: T[] | T | null;
  error: { message?: string; code?: string; details?: string; hint?: string } | null;
}

export interface ScopedPaySupabaseClient {
  auth: {
    getUser: (jwt?: string) => Promise<SupabaseAuthResult>;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        eq: (column: string, value: string) => {
          limit: (count: number) => Promise<SupabaseQueryResult<PolicyVerificationRow>>;
        };
      };
    };
  };
}

export interface ServicePaySupabaseClient {
  rpc: (
    fn: string,
    params: {
      p_user_id: string;
      p_policy_id: string;
      p_mode: "simulated_demo";
      p_idempotency_key: string;
      p_expected_amount: number;
      p_currency: "INR";
      p_order_id: null;
      p_signature_verified: false;
    }
  ) => Promise<SupabaseRpcResult<RpcPaymentRow>>;
}

export interface PayRuntimeConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  totalBudgetMs?: number;
}

export interface PayDependencies {
  getConfig: () => PayRuntimeConfig;
  createUserClient: (
    url: string,
    anonKey: string,
    accessToken: string
  ) => ScopedPaySupabaseClient;
  createServiceClient: (
    url: string,
    serviceRoleKey: string
  ) => ServicePaySupabaseClient;
  now?: () => number;
  logger?: {
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
}

class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function redactSecrets(
  input: unknown,
  extraSecrets: Array<string | undefined> = []
): string {
  let out = String(input ?? "");
  for (const secret of extraSecrets) {
    if (typeof secret === "string" && secret.trim().length >= 6) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out
    .replace(/\bsb_secret_[0-9A-Za-z_-]{10,}\b/g, "[REDACTED_SUPABASE_KEY]")
    .replace(/\beyJ[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{4,}\b/g, "[REDACTED_JWT]")
    .replace(/(Bearer\s+)[0-9A-Za-z._-]+/gi, "$1[REDACTED]");
}

function jsonResponse(
  status: number,
  body: PaySuccessResponse | PayErrorResponse
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function runWithTimeout<T>(
  timeoutMs: number,
  timeoutCode: string,
  timeoutMessage: string,
  work: () => Promise<T>
): Promise<T> {
  if (timeoutMs <= 0) {
    throw new HttpError(503, timeoutCode, timeoutMessage);
  }

  let timerId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => {
        reject(new HttpError(503, timeoutCode, timeoutMessage));
      }, timeoutMs);
    });

    return await Promise.race([work(), timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

function remainingBudgetMs(
  startedAt: number,
  totalBudgetMs: number,
  stageMaxMs: number,
  now: () => number
): number {
  const elapsed = now() - startedAt;
  const remaining = totalBudgetMs - elapsed;
  return Math.max(0, Math.min(stageMaxMs, remaining));
}

async function readBoundedRequestBody(req: Request, maxBytes: number): Promise<string> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const parsedLen = Number(contentLengthHeader.trim());
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      throw new HttpError(
        400,
        "PAYLOAD_TOO_LARGE",
        "Request body exceeds the maximum allowed size."
      );
    }
  }

  if (!req.body) {
    const text = await req.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      throw new HttpError(
        400,
        "PAYLOAD_TOO_LARGE",
        "Request body exceeds the maximum allowed size."
      );
    }
    return text;
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new HttpError(
          400,
          "PAYLOAD_TOO_LARGE",
          "Request body exceeds the maximum allowed size."
        );
      }
      chunks.push(value);
    }
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(combined);
}

function mapRpcError(error: {
  code?: string;
  message?: string;
  details?: string;
}): HttpError {
  const sqlState = String(error.code ?? "").toUpperCase();
  const msg = String(error.message ?? "");

  if (sqlState === "42501") {
    return new HttpError(
      403,
      "FORBIDDEN",
      "You are not authorized to pay for this policy."
    );
  }
  if (sqlState === "23514" || /already fully paid/i.test(msg)) {
    return new HttpError(
      409,
      "POLICY_ALREADY_PAID_UP",
      "This synthetic policy is already marked Paid up."
    );
  }
  if (sqlState === "23505" || /idempotency key already used/i.test(msg)) {
    return new HttpError(
      409,
      "IDEMPOTENCY_CONFLICT",
      "This idempotency key was already used for a different payment request."
    );
  }
  if (sqlState === "22023") {
    return new HttpError(
      400,
      "INVALID_PAYMENT_REQUEST",
      "Payment request parameters failed server validation."
    );
  }

  return new HttpError(
    503,
    "PAYMENT_RPC_FAILED",
    "Unable to record the simulated payment right now. Please retry."
  );
}

export function createPayHandler(deps: PayDependencies) {
  const now = deps.now ?? (() => Date.now());
  const logger = deps.logger ?? console;

  return async function handlePayRequest(req: Request): Promise<Response> {
    const startedAt = now();
    const config = deps.getConfig();
    const totalBudgetMs = config.totalBudgetMs ?? PAY_STAGE_TIMEOUTS_MS.totalBudget;
    const secretValues = [config.supabaseServiceRoleKey];

    try {
      // 1. Method validation (POST only)
      if (req.method !== "POST") {
        throw new HttpError(405, "METHOD_NOT_ALLOWED", "Only POST requests are supported.");
      }

      // 2. Server configuration validation
      const supabaseUrl = config.supabaseUrl?.trim() ?? "";
      const supabaseAnonKey = config.supabaseAnonKey?.trim() ?? "";
      const supabaseServiceRoleKey = config.supabaseServiceRoleKey?.trim() ?? "";

      if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
        throw new HttpError(
          503,
          "SERVICE_UNAVAILABLE",
          "Payment service configuration is incomplete on the server."
        );
      }

      // 3. Extract Bearer JWT from Authorization header
      const authHeader =
        req.headers.get("authorization") ?? req.headers.get("Authorization") ?? "";
      const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      const accessToken = bearerMatch?.[1]?.trim() ?? "";
      if (!accessToken) {
        throw new HttpError(401, "UNAUTHORIZED", "Authentication token is required.");
      }
      secretValues.push(accessToken);

      // 4. Read bounded raw body and strictly validate request schema
      let rawBodyText = "";
      try {
        rawBodyText = await readBoundedRequestBody(req, MAX_RAW_BODY_BYTES);
      } catch (err) {
        if (err instanceof HttpError) throw err;
        throw new HttpError(400, "INVALID_BODY", "Unable to read JSON request body.");
      }

      let body: unknown;
      try {
        body = JSON.parse(rawBodyText);
      } catch {
        throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
      }

      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new HttpError(400, "INVALID_PAYLOAD", "Request body must be a JSON object.");
      }

      const payloadObj = body as Record<string, unknown>;
      for (const key of Object.keys(payloadObj)) {
        if (FORBIDDEN_CLIENT_OVERRIDE_KEYS.has(key.toLowerCase())) {
          throw new HttpError(
            400,
            "FORBIDDEN_PARAMETER",
            "Client-supplied user_id, amount, status, order_id, or reference overrides are not allowed."
          );
        }
      }

      const policyId =
        typeof payloadObj.policy_id === "string" ? payloadObj.policy_id.trim() : "";
      if (!UUID_PATTERN.test(policyId)) {
        throw new HttpError(
          400,
          "INVALID_POLICY_ID",
          "Field 'policy_id' must be a valid UUID."
        );
      }

      const rawMode = payloadObj.mode === undefined ? ALLOWED_PAYMENT_MODE : payloadObj.mode;
      const mode = typeof rawMode === "string" ? rawMode.trim() : "";
      if (mode !== ALLOWED_PAYMENT_MODE) {
        throw new HttpError(
          400,
          "UNSUPPORTED_PAYMENT_MODE",
          "Only 'simulated_demo' mode is enabled in this academic prototype."
        );
      }

      const rawCurrency =
        payloadObj.currency === undefined ? ALLOWED_CURRENCY : payloadObj.currency;
      const currency =
        typeof rawCurrency === "string" ? rawCurrency.trim().toUpperCase() : "";
      if (currency !== ALLOWED_CURRENCY) {
        throw new HttpError(
          400,
          "UNSUPPORTED_CURRENCY",
          "Only INR currency is supported for synthetic demo payments."
        );
      }

      const idempotencyKey =
        typeof payloadObj.idempotency_key === "string"
          ? payloadObj.idempotency_key.trim()
          : "";
      if (
        idempotencyKey.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
        idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH ||
        !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)
      ) {
        throw new HttpError(
          400,
          "INVALID_IDEMPOTENCY_KEY",
          "Field 'idempotency_key' must be 8-128 URL-safe characters."
        );
      }

      // 5. Authenticate caller via Supabase Auth (never trust client-supplied user_id)
      const userClient = deps.createUserClient(supabaseUrl, supabaseAnonKey, accessToken);
      const authStageMs = remainingBudgetMs(
        startedAt,
        totalBudgetMs,
        PAY_STAGE_TIMEOUTS_MS.auth,
        now
      );

      const authResult = await runWithTimeout(
        authStageMs,
        "AUTH_TIMEOUT",
        "Authentication timed out. Please try again.",
        async () => await userClient.auth.getUser(accessToken)
      );

      if (authResult.error || !authResult.data?.user?.id) {
        const authStatus = authResult.error?.status === 403 ? 403 : 401;
        throw new HttpError(
          authStatus,
          authStatus === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
          "Valid authenticated user session is required."
        );
      }

      const verifiedUserId = authResult.data.user.id;

      // 6. Verify caller ownership & authoritative premium_amount via caller-scoped RLS query
      const verifyStageMs = remainingBudgetMs(
        startedAt,
        totalBudgetMs,
        PAY_STAGE_TIMEOUTS_MS.policyVerification,
        now
      );

      const policyRes = await runWithTimeout(
        verifyStageMs,
        "POLICY_LOOKUP_TIMEOUT",
        "Policy verification timed out. Please try again.",
        async () =>
          await userClient
            .from("policies")
            .select(
              "id, user_id, plan_name, synthetic_policy_no, premium_amount, currency, payment_mode, next_due_date, premiums_paid, total_premiums, status"
            )
            .eq("id", policyId)
            .eq("user_id", verifiedUserId)
            .limit(1)
      );

      if (policyRes.error) {
        logger.warn(
          redactSecrets(
            `Caller-scoped policy lookup failed code=${policyRes.error.code ?? "UNKNOWN"}`,
            secretValues
          )
        );
        throw new HttpError(
          503,
          "POLICY_VERIFICATION_FAILED",
          "Unable to verify target policy right now. Please retry."
        );
      }

      const verifiedPolicy = Array.isArray(policyRes.data) ? policyRes.data[0] : null;
      if (!verifiedPolicy || verifiedPolicy.user_id !== verifiedUserId) {
        throw new HttpError(
          403,
          "FORBIDDEN",
          "Policy not found or not owned by authenticated user."
        );
      }

      const verifiedAmount = Number(verifiedPolicy.premium_amount);
      const verifiedCurrency =
        typeof verifiedPolicy.currency === "string"
          ? verifiedPolicy.currency.trim().toUpperCase()
          : "";

      if (
        !Number.isFinite(verifiedAmount) ||
        verifiedAmount <= 0 ||
        verifiedCurrency !== ALLOWED_CURRENCY
      ) {
        throw new HttpError(
          400,
          "INVALID_POLICY_PREMIUM",
          "Policy premium configuration is not eligible for simulated payment."
        );
      }

      // 7. Execute final database authority (`record_verified_demo_payment`) via service_role
      //    Note: We intentionally do NOT short-circuit on `status === 'Paid up'` before invoking
      //    the RPC so that an idempotent retry with the original `idempotency_key` after the
      //    final installment still returns `{ is_duplicate: true }` cleanly inside the DB lock.
      const serviceClient = deps.createServiceClient(supabaseUrl, supabaseServiceRoleKey);
      const rpcStageMs = remainingBudgetMs(
        startedAt,
        totalBudgetMs,
        PAY_STAGE_TIMEOUTS_MS.paymentRpc,
        now
      );

      const rpcRes = await runWithTimeout(
        rpcStageMs,
        "PAYMENT_TIMEOUT",
        "Payment processing timed out. Please retry safely with the same confirmation.",
        async () =>
          await serviceClient.rpc("record_verified_demo_payment", {
            p_user_id: verifiedUserId,
            p_policy_id: policyId,
            p_mode: ALLOWED_PAYMENT_MODE,
            p_idempotency_key: idempotencyKey,
            p_expected_amount: verifiedAmount,
            p_currency: ALLOWED_CURRENCY,
            p_order_id: null,
            p_signature_verified: false,
          })
      );

      if (rpcRes.error) {
        logger.warn(
          redactSecrets(
            `record_verified_demo_payment rejected code=${rpcRes.error.code ?? "UNKNOWN"}`,
            secretValues
          )
        );
        throw mapRpcError(rpcRes.error);
      }

      const rawRow = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
      if (
        !rawRow ||
        typeof rawRow.payment_id !== "string" ||
        typeof rawRow.policy_id !== "string" ||
        typeof rawRow.reference_id !== "string" ||
        typeof rawRow.status !== "string"
      ) {
        throw new HttpError(
          503,
          "INVALID_RPC_RESPONSE",
          "Payment service returned an incomplete confirmation payload."
        );
      }

      const payment: PayPaymentResult = {
        payment_id: rawRow.payment_id,
        policy_id: rawRow.policy_id,
        amount: Number(rawRow.amount ?? verifiedAmount),
        currency: typeof rawRow.currency === "string" ? rawRow.currency : ALLOWED_CURRENCY,
        mode: typeof rawRow.mode === "string" ? rawRow.mode : ALLOWED_PAYMENT_MODE,
        reference_id: rawRow.reference_id,
        status: rawRow.status,
        premiums_paid: Number(rawRow.premiums_paid ?? verifiedPolicy.premiums_paid ?? 0),
        next_due_date:
          typeof rawRow.next_due_date === "string"
            ? rawRow.next_due_date
            : String(verifiedPolicy.next_due_date ?? ""),
        is_duplicate: Boolean(rawRow.is_duplicate),
      };

      return jsonResponse(200, {
        success: true,
        payment,
      });
    } catch (err) {
      if (err instanceof HttpError) {
        return jsonResponse(err.status, {
          success: false,
          error: {
            code: err.code,
            message: err.message,
          },
        });
      }

      logger.error(
        redactSecrets(
          `Unexpected pay Edge Function error: ${err instanceof Error ? err.message : String(err)}`,
          secretValues
        )
      );

      return jsonResponse(500, {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected internal payment error occurred.",
        },
      });
    }
  };
}
