#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  fetchPaymentByIdempotencyKey,
  submitSimulatedDemoPayment,
} from "../src/services/paymentService.js";
import {
  PAYMENT_ERROR_CODES,
  PAYMENT_MODE_SIMULATED,
  buildPendingAttemptKey,
  generateIdempotencyKey,
  normalizePaySuccessResponse,
  resolveReceiptPayment,
  validatePayRequest,
} from "../src/utils/paymentResponse.js";
import {
  createPendingPaymentStore,
  prepareOrReconcilePolicyAttempt,
  reconcilePendingAttempts,
} from "../src/utils/pendingPaymentStore.js";

function createMockAsyncStorage(initialData = {}) {
  const backing = new Map(Object.entries(initialData));
  return {
    _backing: backing,
    async getItem(key) {
      return backing.has(key) ? backing.get(key) : null;
    },
    async setItem(key, value) {
      backing.set(key, String(value));
    },
    async removeItem(key) {
      backing.delete(key);
    },
  };
}

const VALID_POLICY_ID = "11111111-1111-4111-8111-111111111111";
const VALID_SESSION = {
  access_token: "user-jwt-token-sample",
  user: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
};

function makeMockSupabase(invokeImpl) {
  const calls = [];
  return {
    _calls: calls,
    functions: {
      async invoke(fnName, options) {
        calls.push({ fnName, options });
        return await invokeImpl(fnName, options);
      },
    },
  };
}

test("1. Client validation blocks invalid policyId/idempotencyKey and unauthenticated sessions before invoke", async () => {
  const sb = makeMockSupabase(async () => ({
    data: { success: true },
    error: null,
  }));

  for (const [policyId, key] of [
    ["not-uuid", "valid-key-123456"],
    [VALID_POLICY_ID, "short"],
    [VALID_POLICY_ID, "bad key with spaces"],
    ["", "valid-key-123456"],
  ]) {
    const val = validatePayRequest({ policyId, idempotencyKey: key });
    assert.equal(val.valid, false);
    const res = await submitSimulatedDemoPayment({
      policyId,
      idempotencyKey: key,
      session: VALID_SESSION,
      supabaseClient: sb,
    });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, PAYMENT_ERROR_CODES.INVALID_INPUT);
  }

  const noAuth = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: "valid-key-123456",
    session: null,
    supabaseClient: sb,
  });
  assert.equal(noAuth.ok, false);
  assert.equal(noAuth.errorCode, PAYMENT_ERROR_CODES.UNAUTHENTICATED);
  assert.equal(sb._calls.length, 0);
});

test("2. Service sends simulated_demo payload without user_id, expected_amount, or Razorpay fields", async () => {
  const key = generateIdempotencyKey(VALID_POLICY_ID);
  assert.ok(key.length >= 20);

  const sb = makeMockSupabase(async () => ({
    data: {
      success: true,
      payment: {
        payment_id: "99999999-9999-4999-8999-999999999999",
        policy_id: VALID_POLICY_ID,
        amount: 18450,
        currency: "INR",
        mode: "simulated_demo",
        reference_id: "SIM-DEMO-ABC1234567",
        status: "simulated_success",
        premiums_paid: 10,
        next_due_date: "2027-12-15",
        is_duplicate: false,
      },
    },
    error: null,
  }));

  const res = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: key,
    session: VALID_SESSION,
    supabaseClient: sb,
  });

  assert.equal(res.ok, true);
  assert.equal(sb._calls.length, 1);
  assert.equal(sb._calls[0].fnName, "pay");
  assert.deepEqual(sb._calls[0].options, {
    body: {
      policy_id: VALID_POLICY_ID,
      mode: PAYMENT_MODE_SIMULATED,
      currency: "INR",
      idempotency_key: key,
    },
  });
  assert.equal("user_id" in sb._calls[0].options.body, false);
  assert.equal("expected_amount" in sb._calls[0].options.body, false);
  assert.equal("amount" in sb._calls[0].options.body, false);
  assert.equal("order_id" in sb._calls[0].options.body, false);
});

test("3. Preserves identical idempotency key across timeout retry and lost-response replay", async () => {
  const policy = { id: VALID_POLICY_ID, premiums_paid: 9 };
  const attemptKey1 = buildPendingAttemptKey(policy);
  const attemptKey2 = buildPendingAttemptKey(policy);
  assert.equal(attemptKey1, `${VALID_POLICY_ID}:9`);
  assert.equal(attemptKey1, attemptKey2);

  const stableKey = generateIdempotencyKey(policy.id);
  let callNum = 0;

  const sb = makeMockSupabase(async () => {
    callNum += 1;
    if (callNum === 1) {
      // Simulate hanging request triggering client timeout
      return await new Promise(() => {});
    }
    // Retry succeeds via idempotent replay
    return {
      data: {
        success: true,
        payment: {
          payment_id: "99999999-9999-4999-8999-999999999999",
          policy_id: VALID_POLICY_ID,
          amount: 18450,
          currency: "INR",
          mode: "simulated_demo",
          reference_id: "SIM-DEMO-REPLAY01",
          status: "simulated_success",
          premiums_paid: 10,
          next_due_date: "2027-12-15",
          is_duplicate: true,
        },
      },
      error: null,
    };
  });

  const firstAttempt = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: stableKey,
    session: VALID_SESSION,
    supabaseClient: sb,
    timeoutMs: 25,
  });
  assert.equal(firstAttempt.ok, false);
  assert.equal(firstAttempt.errorCode, PAYMENT_ERROR_CODES.TIMEOUT);

  const retryAttempt = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: stableKey,
    session: VALID_SESSION,
    supabaseClient: sb,
    timeoutMs: 500,
  });
  assert.equal(retryAttempt.ok, true);
  assert.equal(retryAttempt.payment.is_duplicate, true);
  assert.equal(
    sb._calls[0].options.body.idempotency_key,
    sb._calls[1].options.body.idempotency_key
  );
});

test("4. Maps HTTP/Edge errors cleanly (401, 403, 409 conflict/paid-up, network)", async () => {
  for (const [status, backendCode, expectedErrorCode] of [
    [401, "UNAUTHORIZED", PAYMENT_ERROR_CODES.SESSION_EXPIRED],
    [403, "FORBIDDEN", PAYMENT_ERROR_CODES.FORBIDDEN],
    [409, "IDEMPOTENCY_CONFLICT", PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT],
    [409, "POLICY_ALREADY_PAID_UP", PAYMENT_ERROR_CODES.ALREADY_PAID_UP],
    [503, "PAYMENT_RPC_FAILED", PAYMENT_ERROR_CODES.SERVICE_UNAVAILABLE],
  ]) {
    const sb = makeMockSupabase(async () => ({
      data: null,
      error: {
        name: "FunctionsHttpError",
        status,
        context: {
          status,
          async json() {
            return { success: false, error: { code: backendCode, message: "err" } };
          },
        },
      },
    }));

    const res = await submitSimulatedDemoPayment({
      policyId: VALID_POLICY_ID,
      idempotencyKey: "valid-key-123456",
      session: VALID_SESSION,
      supabaseClient: sb,
    });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, expectedErrorCode);
  }

  const netSb = makeMockSupabase(async () => ({
    data: null,
    error: { name: "FunctionsFetchError", message: "Failed to send a request" },
  }));
  const netRes = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: "valid-key-123456",
    session: VALID_SESSION,
    supabaseClient: netSb,
  });
  assert.equal(netRes.ok, false);
  assert.equal(netRes.errorCode, PAYMENT_ERROR_CODES.NETWORK_ERROR);

  assert.equal(normalizePaySuccessResponse({ success: true }).ok, false);
});

test("5. Receipt lookup strictly selects payment_id or fallbackPayment rather than assuming payments[0]", () => {
  const olderPayment = {
    id: "pay-older-001",
    policy_id: VALID_POLICY_ID,
    amount: 18450,
    currency: "INR",
    mode: "simulated_demo",
    reference_id: "SIM-DEMO-OLDER",
    status: "simulated_success",
    paid_at: "2026-12-01T10:00:00Z",
  };
  const newPaymentRow = {
    id: "pay-new-002",
    policy_id: VALID_POLICY_ID,
    amount: 18450,
    currency: "INR",
    mode: "simulated_demo",
    reference_id: "SIM-DEMO-NEW002",
    status: "simulated_success",
    paid_at: "2026-12-03T10:00:00Z",
  };

  // Even if payments[0] is olderPayment, matching by paymentId picks newPaymentRow!
  const matched = resolveReceiptPayment({
    payments: [olderPayment, newPaymentRow],
    paymentId: "pay-new-002",
  });
  assert.equal(matched?.id, "pay-new-002");
  assert.equal(matched?.reference_id, "SIM-DEMO-NEW002");

  // If payments list is stale and doesn't yet include pay-new-003, falls back to returned payment (never payments[0])
  const fallbackUsed = resolveReceiptPayment({
    payments: [olderPayment],
    paymentId: "pay-new-003",
    fallbackPayment: {
      payment_id: "pay-new-003",
      policy_id: VALID_POLICY_ID,
      amount: 18450,
      currency: "INR",
      mode: "simulated_demo",
      reference_id: "SIM-DEMO-NEW003",
      status: "simulated_success",
    },
  });
  assert.equal(fallbackUsed?.id, "pay-new-003");
  assert.equal(fallbackUsed?.reference_id, "SIM-DEMO-NEW003");
});

test("6. Translations parity, academic notice presence, and client security boundary checks", () => {
  const root = process.cwd();
  const translations = fs.readFileSync(path.join(root, "src/i18n/translations.js"), "utf8");
  assert.ok(
    translations.includes("Simulated Demo Payment — No Real Money Charged."),
    "Required English academic prototype notice must be present"
  );

  for (const key of [
    "pay_confirm_eyebrow",
    "pay_simulated_notice",
    "pay_mode_simulated_label",
    "pay_amount_due",
    "pay_confirm_cta",
    "pay_retry_cta",
    "pay_already_paid_title",
    "pay_success_toast",
    "pay_duplicate_toast",
    "pay_reconciled_toast",
    "pay_err_timeout",
  ]) {
    const matches = translations.match(new RegExp(`\\b${key}:`, "g")) || [];
    assert.equal(matches.length, 2, `Translation key ${key} must exist in both en and hi`);
  }

  // Ensure client code never directly writes payments/policies or calls payment RPC directly
  const srcFiles = [
    "src/services/paymentService.js",
    "src/utils/paymentResponse.js",
    "src/utils/pendingPaymentStore.js",
    "src/components/policies/PayConfirmSheet.js",
    "src/components/policies/SampleReceiptSheet.js",
    "src/screens/HomeScreen.js",
    "src/screens/PoliciesScreen.js",
    "src/navigation/MainAppShell.js",
  ];
  for (const rel of srcFiles) {
    const content = fs.readFileSync(path.join(root, rel), "utf8");
    assert.equal(
      /record_verified_demo_payment|razorpay|rzp_live_|rzp_test_|SUPABASE_SERVICE_ROLE_KEY/i.test(
        content
      ),
      false,
      `${rel} must not contain payment RPC direct calls, Razorpay checkout, or secrets`
    );
    assert.equal(
      /\.from\(\s*["'](?:payments|policies)["']\s*\)\s*\.\s*(?:insert|update|delete|upsert)\b/.test(
        content
      ),
      false,
      `${rel} must never directly mutate payments or policies`
    );
  }
});

test("7. Persists pending idempotency keys across simulated app restarts and isolates per user", async () => {
  const storage = createMockAsyncStorage();
  const userId = VALID_SESSION.user.id;
  const policy = { id: VALID_POLICY_ID, premiums_paid: 9 };

  // Session 1 before app kill/restart
  const storeBeforeRestart = createPendingPaymentStore({ storage, userId });
  const firstPrep = await prepareOrReconcilePolicyAttempt({
    store: storeBeforeRestart,
    policy,
    payments: [],
  });
  assert.equal(firstPrep.action, "ready");
  assert.equal(firstPrep.reused, false);
  assert.ok(firstPrep.idempotencyKey.length >= 20);

  // Confirm another user cannot read user 1's pending key
  const otherUserStore = createPendingPaymentStore({
    storage,
    userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  });
  assert.equal((await otherUserStore.loadAll()).length, 0);

  // Session 2 after simulated cold app restart (brand new store instance over same persisted storage)
  const storeAfterRestart = createPendingPaymentStore({ storage, userId });
  const persistedEntries = await storeAfterRestart.loadAll();
  assert.equal(persistedEntries.length, 1);
  assert.equal(persistedEntries[0].idempotencyKey, firstPrep.idempotencyKey);

  // Same policy/installment reuses exact key across restart when server confirms unpaid
  const secondPrep = await prepareOrReconcilePolicyAttempt({
    store: storeAfterRestart,
    policy,
    payments: [],
    fetchPaymentByIdempotencyKey: async () => ({ payment: null, error: null }),
  });
  assert.equal(secondPrep.action, "ready");
  assert.equal(secondPrep.reused, true);
  assert.equal(secondPrep.idempotencyKey, firstPrep.idempotencyKey);
});

test("8. Reconciles lost response after server success without creating a new attempt or double-charging", async () => {
  const storage = createMockAsyncStorage();
  const userId = VALID_SESSION.user.id;
  const policyBefore = { id: VALID_POLICY_ID, premiums_paid: 9 };

  // Session 1 generates and persists attempt key before request
  const store1 = createPendingPaymentStore({ storage, userId });
  const prep1 = await prepareOrReconcilePolicyAttempt({
    store: store1,
    policy: policyBefore,
    payments: [],
  });
  const originalKey = prep1.idempotencyKey;

  // Suppose server committed payment with `originalKey`, then app crashed before getting HTTP 200
  const committedServerRow = {
    id: "pay-server-committed-01",
    user_id: userId,
    policy_id: VALID_POLICY_ID,
    amount: 18450,
    currency: "INR",
    mode: "simulated_demo",
    idempotency_key: originalKey,
    reference_id: "SIM-DEMO-LOST001",
    status: "simulated_success",
    paid_at: "2026-12-03T17:05:00Z",
  };

  // Session 2 after restart: verify pre-checkout reconciliation catches the already-committed row
  const store2 = createPendingPaymentStore({ storage, userId });
  let rpcPolicyQueries = 0;
  const mockSupabaseForLookup = {
    from(table) {
      assert.equal(table, "payments");
      return {
        select() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    async limit() {
                      rpcPolicyQueries += 1;
                      return { data: [committedServerRow], error: null };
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

  const reconciled = await prepareOrReconcilePolicyAttempt({
    store: store2,
    policy: policyBefore,
    payments: [], // stale local cache before refresh
    fetchPaymentByIdempotencyKey: (key) =>
      fetchPaymentByIdempotencyKey({
        idempotencyKey: key,
        userId,
        supabaseClient: mockSupabaseForLookup,
      }),
  });

  assert.equal(rpcPolicyQueries, 1);
  assert.equal(reconciled.action, "reconciled_existing");
  assert.equal(reconciled.payment.id, "pay-server-committed-01");
  assert.equal(reconciled.payment.reference_id, "SIM-DEMO-LOST001");
  assert.equal((await store2.loadAll()).length, 0, "Reconciled entry must be cleared from storage");

  // Also test background startup reconciliation when refreshed `payments` list includes the committed row
  const store3 = createPendingPaymentStore({ storage, userId });
  await store3.savePendingAttempt({
    policyId: VALID_POLICY_ID,
    premiumsPaid: 9,
    idempotencyKey: "mylic-pay-bg-recover-01",
  });
  const bgResult = await reconcilePendingAttempts({
    store: store3,
    payments: [{ ...committedServerRow, idempotency_key: "mylic-pay-bg-recover-01" }],
  });
  assert.equal(bgResult.reconciled.length, 1);
  assert.equal(bgResult.pending.length, 0);
  assert.equal((await store3.loadAll()).length, 0);
});

test("9. Offline reconciliation error preserves original key and never creates a conflicting key", async () => {
  const storage = createMockAsyncStorage();
  const userId = VALID_SESSION.user.id;
  const policy = { id: VALID_POLICY_ID, premiums_paid: 9 };

  const store1 = createPendingPaymentStore({ storage, userId });
  const initial = await prepareOrReconcilePolicyAttempt({
    store: store1,
    policy,
    payments: [],
  });

  const store2 = createPendingPaymentStore({ storage, userId });
  const offlineRetry = await prepareOrReconcilePolicyAttempt({
    store: store2,
    policy,
    payments: [],
    fetchPaymentByIdempotencyKey: async () => ({
      payment: null,
      error: new Error("Network offline"),
    }),
  });

  assert.equal(offlineRetry.action, "ready");
  assert.equal(offlineRetry.reused, true);
  assert.equal(offlineRetry.idempotencyKey, initial.idempotencyKey);
  assert.equal((await store2.loadAll()).length, 1);
});

test("10. Retry after restart uses original key and reconciles is_duplicate=true response with exact receipt", async () => {
  const storage = createMockAsyncStorage();
  const userId = VALID_SESSION.user.id;
  const policy = { id: VALID_POLICY_ID, premiums_paid: 9 };

  // Session 1 saves key and fails with timeout
  const store1 = createPendingPaymentStore({ storage, userId });
  const prep1 = await prepareOrReconcilePolicyAttempt({
    store: store1,
    policy,
    payments: [],
  });
  const originalKey = prep1.idempotencyKey;

  const hangingSb = makeMockSupabase(async () => await new Promise(() => {}));
  const timedOut = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: originalKey,
    session: VALID_SESSION,
    supabaseClient: hangingSb,
    timeoutMs: 20,
  });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.errorCode, PAYMENT_ERROR_CODES.TIMEOUT);

  // Restart into Session 2 -> key still persisted -> retry with original key gets is_duplicate=true
  const store2 = createPendingPaymentStore({ storage, userId });
  const prepAfterRestart = await prepareOrReconcilePolicyAttempt({
    store: store2,
    policy,
    payments: [],
    fetchPaymentByIdempotencyKey: async () => ({ payment: null, error: null }),
  });
  assert.equal(prepAfterRestart.idempotencyKey, originalKey);

  const duplicateSb = makeMockSupabase(async (_fn, opts) => {
    assert.equal(opts.body.idempotency_key, originalKey);
    return {
      data: {
        success: true,
        payment: {
          payment_id: "pay-dup-reconciled-77",
          policy_id: VALID_POLICY_ID,
          amount: 18450,
          currency: "INR",
          mode: "simulated_demo",
          reference_id: "SIM-DEMO-DUP77",
          status: "simulated_success",
          premiums_paid: 10,
          next_due_date: "2027-12-15",
          is_duplicate: true,
        },
      },
      error: null,
    };
  });

  const retryRes = await submitSimulatedDemoPayment({
    policyId: VALID_POLICY_ID,
    idempotencyKey: prepAfterRestart.idempotencyKey,
    session: VALID_SESSION,
    supabaseClient: duplicateSb,
  });
  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.payment.is_duplicate, true);

  await store2.clearPendingAttempt({
    attemptKey: prepAfterRestart.attemptKey,
    policyId: VALID_POLICY_ID,
    idempotencyKey: prepAfterRestart.idempotencyKey,
  });
  assert.equal((await store2.loadAll()).length, 0);

  const receiptRow = resolveReceiptPayment({
    payments: [
      { id: "pay-old-01", reference_id: "SIM-DEMO-OLD01" },
      { id: "pay-dup-reconciled-77", reference_id: "SIM-DEMO-DUP77", amount: 18450 },
    ],
    paymentId: retryRes.payment.payment_id,
    fallbackPayment: retryRes.payment,
  });
  assert.equal(receiptRow?.id, "pay-dup-reconciled-77");
  assert.equal(receiptRow?.reference_id, "SIM-DEMO-DUP77");
});
