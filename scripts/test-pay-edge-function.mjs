#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";

import {
  ALLOWED_CURRENCY,
  ALLOWED_PAYMENT_MODE,
  MAX_RAW_BODY_BYTES,
  createPayHandler,
} from "../supabase/functions/pay/handler.ts";

const VALID_USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const VALID_POLICY_ID = "11111111-1111-4111-8111-111111111111";
const VALID_PAYMENT_ID = "99999999-9999-4999-8999-999999999999";

function createHarness(overrides = {}) {
  const captured = {
    authTokens: [],
    policyQueries: [],
    rpcCalls: [],
    warnings: [],
    errors: [],
    nowMs: 1000,
  };

  const defaultConfig = {
    supabaseUrl: "https://example.supabase.co",
    supabaseAnonKey: "public-anon-key-placeholder",
    supabaseServiceRoleKey: "sb_secret_sensitive_service_role_key_12345",
    totalBudgetMs: 18000,
    ...overrides.config,
  };

  const defaultPolicyRows =
    overrides.policyRows !== undefined
      ? overrides.policyRows
      : [
          {
            id: VALID_POLICY_ID,
            user_id: VALID_USER_ID,
            plan_name: "LIC's New Jeevan Anand",
            synthetic_policy_no: "DEMO-AN-001",
            premium_amount: 18450,
            currency: "INR",
            payment_mode: "Yearly",
            next_due_date: "2026-12-15",
            premiums_paid: 9,
            total_premiums: 21,
            status: "Due soon",
          },
        ];

  const handler = createPayHandler({
    getConfig: () => defaultConfig,
    now: () => captured.nowMs,
    logger: {
      warn: (msg) => captured.warnings.push(String(msg)),
      error: (msg) => captured.errors.push(String(msg)),
    },
    createUserClient: (_url, _anonKey, accessToken) => {
      captured.authTokens.push(accessToken);
      return {
        auth: {
          async getUser(jwt) {
            if (overrides.getUserImpl) {
              return await overrides.getUserImpl(jwt);
            }
            if (jwt === "valid-user-jwt") {
              return { data: { user: { id: VALID_USER_ID } }, error: null };
            }
            if (jwt === "forbidden-jwt") {
              return { data: { user: null }, error: { message: "Forbidden", status: 403 } };
            }
            return { data: { user: null }, error: { message: "Invalid JWT", status: 401 } };
          },
        },
        from(table) {
          return {
            select(columns) {
              return {
                eq(col1, val1) {
                  return {
                    eq(col2, val2) {
                      return {
                        async limit(count) {
                          captured.policyQueries.push({
                            table,
                            columns,
                            filters: { [col1]: val1, [col2]: val2 },
                            limit: count,
                          });
                          if (overrides.policyQueryImpl) {
                            return await overrides.policyQueryImpl({
                              table,
                              columns,
                              filters: { [col1]: val1, [col2]: val2 },
                            });
                          }
                          const matching = defaultPolicyRows.filter(
                            (r) => r.id === val1 && r.user_id === val2
                          );
                          return { data: matching.slice(0, count), error: null };
                        },
                      };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
    createServiceClient: () => ({
      async rpc(fn, params) {
        captured.rpcCalls.push({ fn, params });
        if (overrides.rpcImpl) {
          return await overrides.rpcImpl(fn, params);
        }
        return {
          data: [
            {
              payment_id: VALID_PAYMENT_ID,
              policy_id: params.p_policy_id,
              amount: params.p_expected_amount,
              currency: "INR",
              mode: "simulated_demo",
              reference_id: "SIM-DEMO-ABC1234567",
              status: "simulated_success",
              premiums_paid: 10,
              next_due_date: "2027-12-15",
              is_duplicate: false,
            },
          ],
          error: null,
        };
      },
    }),
  });

  return { handler, captured };
}

function makeRequest(body, options = {}) {
  const method = options.method ?? "POST";
  const headers = new Headers({
    "Content-Type": "application/json",
  });
  if (options.token !== null) {
    headers.set("Authorization", `Bearer ${options.token ?? "valid-user-jwt"}`);
  }
  const rawBody =
    typeof body === "string"
      ? body
      : body === undefined
        ? undefined
        : JSON.stringify(body);
  return new Request("https://example.supabase.co/functions/v1/pay", {
    method,
    headers,
    body: method === "GET" ? undefined : rawBody,
  });
}

test("1. Rejects non-POST methods, missing/invalid auth, and forbidden sessions", async () => {
  const { handler, captured } = createHarness();

  const getRes = await handler(makeRequest(undefined, { method: "GET" }));
  assert.equal(getRes.status, 405);

  const noAuthRes = await handler(
    makeRequest(
      { policy_id: VALID_POLICY_ID, mode: "simulated_demo", idempotency_key: "key-12345678" },
      { token: null }
    )
  );
  assert.equal(noAuthRes.status, 401);

  const badJwtRes = await handler(
    makeRequest(
      { policy_id: VALID_POLICY_ID, mode: "simulated_demo", idempotency_key: "key-12345678" },
      { token: "bad-jwt" }
    )
  );
  assert.equal(badJwtRes.status, 401);

  const forbiddenRes = await handler(
    makeRequest(
      { policy_id: VALID_POLICY_ID, mode: "simulated_demo", idempotency_key: "key-12345678" },
      { token: "forbidden-jwt" }
    )
  );
  assert.equal(forbiddenRes.status, 403);
  assert.equal(captured.rpcCalls.length, 0);
});

test("2. Rejects oversized bodies, malformed JSON, Razorpay/live modes, non-INR, and client amount/user overrides", async () => {
  const { handler, captured } = createHarness();

  const hugeRes = await handler(makeRequest("x".repeat(MAX_RAW_BODY_BYTES + 10)));
  assert.equal(hugeRes.status, 400);
  const hugeJson = await hugeRes.json();
  assert.equal(hugeJson.error.code, "PAYLOAD_TOO_LARGE");

  const badJsonRes = await handler(makeRequest("{broken-json"));
  assert.equal(badJsonRes.status, 400);

  for (const overridePayload of [
    { policy_id: VALID_POLICY_ID, idempotency_key: "key-12345678", user_id: OTHER_USER_ID },
    { policy_id: VALID_POLICY_ID, idempotency_key: "key-12345678", expected_amount: 1 },
    { policy_id: VALID_POLICY_ID, idempotency_key: "key-12345678", amount: 1 },
    { policy_id: VALID_POLICY_ID, idempotency_key: "key-12345678", signature_verified: true },
    { policy_id: VALID_POLICY_ID, idempotency_key: "key-12345678", order_id: "order_test_123" },
    { policy_id: VALID_POLICY_ID, idempotency_key: "key-12345678", reference_id: "FAKE-123" },
  ]) {
    const res = await handler(makeRequest(overridePayload));
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.error.code, "FORBIDDEN_PARAMETER");
  }

  for (const invalidMode of ["razorpay_test", "live", "upi", ""]) {
    const res = await handler(
      makeRequest({
        policy_id: VALID_POLICY_ID,
        mode: invalidMode,
        idempotency_key: "key-12345678",
      })
    );
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.error.code, "UNSUPPORTED_PAYMENT_MODE");
  }

  const usdRes = await handler(
    makeRequest({
      policy_id: VALID_POLICY_ID,
      mode: "simulated_demo",
      currency: "USD",
      idempotency_key: "key-12345678",
    })
  );
  assert.equal(usdRes.status, 400);
  assert.equal((await usdRes.json()).error.code, "UNSUPPORTED_CURRENCY");

  const shortKeyRes = await handler(
    makeRequest({
      policy_id: VALID_POLICY_ID,
      mode: "simulated_demo",
      idempotency_key: "short",
    })
  );
  assert.equal(shortKeyRes.status, 400);
  assert.equal((await shortKeyRes.json()).error.code, "INVALID_IDEMPOTENCY_KEY");

  const badUuidRes = await handler(
    makeRequest({
      policy_id: "not-a-uuid",
      mode: "simulated_demo",
      idempotency_key: "key-12345678",
    })
  );
  assert.equal(badUuidRes.status, 400);
  assert.equal((await badUuidRes.json()).error.code, "INVALID_POLICY_ID");

  assert.equal(captured.rpcCalls.length, 0);
});

test("3. Enforces caller-scoped RLS policy check before RPC and prevents cross-user payment", async () => {
  const { handler, captured } = createHarness({
    policyRows: [
      {
        id: VALID_POLICY_ID,
        user_id: OTHER_USER_ID, // Owned by another user!
        premium_amount: 18450,
        currency: "INR",
        premiums_paid: 2,
        total_premiums: 20,
        status: "In force",
      },
    ],
  });

  const res = await handler(
    makeRequest({
      policy_id: VALID_POLICY_ID,
      mode: ALLOWED_PAYMENT_MODE,
      idempotency_key: "mylic-pay-crossuser-01",
    })
  );

  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, "FORBIDDEN");
  assert.equal(captured.policyQueries.length, 1);
  assert.equal(captured.policyQueries[0].filters.user_id, VALID_USER_ID);
  assert.equal(captured.rpcCalls.length, 0, "RPC must not run when caller-scoped check fails");
});

test("4. Records verified simulated_demo payment using server-verified amount from caller-scoped policy", async () => {
  const { handler, captured } = createHarness();

  const res = await handler(
    makeRequest({
      policy_id: VALID_POLICY_ID,
      mode: "simulated_demo",
      idempotency_key: "mylic-pay-attempt-001",
    })
  );

  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  const json = await res.json();
  assert.equal(json.success, true);
  assert.deepEqual(json.payment, {
    payment_id: VALID_PAYMENT_ID,
    policy_id: VALID_POLICY_ID,
    amount: 18450,
    currency: ALLOWED_CURRENCY,
    mode: ALLOWED_PAYMENT_MODE,
    reference_id: "SIM-DEMO-ABC1234567",
    status: "simulated_success",
    premiums_paid: 10,
    next_due_date: "2027-12-15",
    is_duplicate: false,
  });

  assert.equal(captured.policyQueries.length, 1);
  assert.equal(captured.rpcCalls.length, 1);
  assert.equal(captured.rpcCalls[0].fn, "record_verified_demo_payment");
  assert.deepEqual(captured.rpcCalls[0].params, {
    p_user_id: VALID_USER_ID,
    p_policy_id: VALID_POLICY_ID,
    p_mode: "simulated_demo",
    p_idempotency_key: "mylic-pay-attempt-001",
    p_expected_amount: 18450,
    p_currency: "INR",
    p_order_id: null,
    p_signature_verified: false,
  });
});

test("5. Preserves idempotent retry even when policy already became Paid up", async () => {
  const { handler, captured } = createHarness({
    policyRows: [
      {
        id: VALID_POLICY_ID,
        user_id: VALID_USER_ID,
        premium_amount: 2240,
        currency: "INR",
        premiums_paid: 180,
        total_premiums: 180,
        status: "Paid up",
      },
    ],
    rpcImpl: async (_fn, params) => ({
      data: [
        {
          payment_id: VALID_PAYMENT_ID,
          policy_id: params.p_policy_id,
          amount: 2240,
          currency: "INR",
          mode: "simulated_demo",
          reference_id: "SIM-DEMO-FINAL180",
          status: "simulated_success",
          premiums_paid: 180,
          next_due_date: "2040-01-01",
          is_duplicate: true,
        },
      ],
      error: null,
    }),
  });

  const retryRes = await handler(
    makeRequest({
      policy_id: VALID_POLICY_ID,
      mode: "simulated_demo",
      idempotency_key: "mylic-pay-final-180",
    })
  );

  assert.equal(retryRes.status, 200);
  const json = await retryRes.json();
  assert.equal(json.success, true);
  assert.equal(json.payment.is_duplicate, true);
  assert.equal(json.payment.reference_id, "SIM-DEMO-FINAL180");
  assert.equal(captured.rpcCalls.length, 1);
});

test("6. Maps RPC SQLSTATE errors (23505, 23514, 42501, 22023) and redacts secrets from logs", async () => {
  for (const [sqlCode, expectedStatus, expectedCode] of [
    ["23505", 409, "IDEMPOTENCY_CONFLICT"],
    ["23514", 409, "POLICY_ALREADY_PAID_UP"],
    ["42501", 403, "FORBIDDEN"],
    ["22023", 400, "INVALID_PAYMENT_REQUEST"],
  ]) {
    const { handler, captured } = createHarness({
      rpcImpl: async () => ({
        data: null,
        error: { code: sqlCode, message: "Database rejected call" },
      }),
    });

    const res = await handler(
      makeRequest({
        policy_id: VALID_POLICY_ID,
        mode: "simulated_demo",
        idempotency_key: "mylic-pay-err-check",
      })
    );
    assert.equal(res.status, expectedStatus);
    const json = await res.json();
    assert.equal(json.error.code, expectedCode);
    assert.equal(captured.warnings.length, 1);
  }

  // Ensure secrets never leak on unexpected throws
  const { handler: crashHandler, captured: crashCaptured } = createHarness({
    rpcImpl: async () => {
      throw new Error(
        "Failure with sb_secret_sensitive_service_role_key_12345 and Bearer valid-user-jwt"
      );
    },
  });
  const crashRes = await crashHandler(
    makeRequest({
      policy_id: VALID_POLICY_ID,
      mode: "simulated_demo",
      idempotency_key: "mylic-pay-crash-check",
    })
  );
  assert.equal(crashRes.status, 500);
  const crashJson = await crashRes.json();
  assert.equal(crashJson.error.code, "INTERNAL_ERROR");
  assert.equal(
    crashCaptured.errors.some((line) => line.includes("sb_secret_sensitive_service_role_key_12345")),
    false
  );
  assert.equal(
    crashCaptured.errors.some((line) => line.includes("valid-user-jwt")),
    false
  );
});
