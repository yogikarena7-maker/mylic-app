#!/usr/bin/env node
/**
 * Live Mission 5.2 verification runner for the deployed `pay` Edge Function.
 * Uses ONLY EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY from `.env`
 * and an isolated synthetic test account. Prints no tokens or secrets.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

import {
  fetchPaymentByIdempotencyKey,
  submitSimulatedDemoPayment,
} from "../src/services/paymentService.js";
import {
  generateIdempotencyKey,
  resolveReceiptPayment,
} from "../src/utils/paymentResponse.js";

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  const out = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}

const env = loadDotEnv();
const supabaseUrl = env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env");
  process.exit(1);
}

const payEndpoint = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/pay`;

async function main() {
  // 1. Unauthenticated request -> 401
  const unauthRes = await fetch(payEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
    },
    body: JSON.stringify({
      policy_id: "11111111-1111-4111-8111-111111111111",
      mode: "simulated_demo",
      currency: "INR",
      idempotency_key: "live-unauth-probe-001",
    }),
  });
  console.log(`CHECK 1 — Unauthenticated POST /pay -> HTTP ${unauthRes.status}`);
  assert.equal(unauthRes.status, 401, `Expected HTTP 401 for unauthenticated call, got ${unauthRes.status}`);

  // 2. Create isolated synthetic test account
  const sb = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const uniqueTag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const testEmail = process.env.MYLIC_TEST_EMAIL || `mylic.payverify.${uniqueTag}@mylic-academic.dev`;
  const testPassword = process.env.MYLIC_TEST_PASSWORD || `DemoPayVerify!${uniqueTag}`;

  let session = null;
  if (process.env.MYLIC_TEST_EMAIL && process.env.MYLIC_TEST_PASSWORD) {
    const signInRes = await sb.auth.signInWithPassword({
      email: testEmail,
      password: testPassword,
    });
    if (signInRes.error) {
      console.error("CHECK 2 SETUP FAILED — signIn error:", signInRes.error.message);
      process.exit(2);
    }
    session = signInRes.data?.session ?? null;
  } else {
    const signUpRes = await sb.auth.signUp({
      email: testEmail,
      password: testPassword,
      options: { data: { full_name: "Pay Verify Synthetic" } },
    });

    if (signUpRes.error) {
      console.error("CHECK 2 SETUP FAILED — signUp error:", signUpRes.error.message);
      process.exit(2);
    }
    session = signUpRes.data?.session ?? null;
  }
  if (!session) {
    console.error("CHECK 2 SETUP BLOCKED — signUp succeeded but email confirmation is required (session is null).");
    process.exit(3);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${session.access_token}` } },
  });

  const userId = session.user.id;
  console.log("CHECK 2 — Dedicated synthetic test user signed up and authenticated.");

  // Fetch seeded synthetic policies
  const polBeforeRes = await userClient
    .from("policies")
    .select(
      "id, user_id, plan_name, synthetic_policy_no, premium_amount, currency, payment_mode, next_due_date, premiums_paid, total_premiums, status"
    )
    .eq("user_id", userId)
    .order("next_due_date", { ascending: true });

  assert.equal(polBeforeRes.error, null);
  assert.ok(Array.isArray(polBeforeRes.data) && polBeforeRes.data.length >= 1, "Expected seeded synthetic policies");

  const targetPolicy = polBeforeRes.data[0];
  console.log(
    `TARGET SYNTHETIC POLICY — ${targetPolicy.synthetic_policy_no} | status=${targetPolicy.status} | paid=${targetPolicy.premiums_paid}/${targetPolicy.total_premiums} | due=${targetPolicy.next_due_date} | premium=${targetPolicy.premium_amount} ${targetPolicy.currency}`
  );

  // 3. Invalid payload & client override attempts -> rejected (HTTP 400)
  for (const [label, body] of [
    [
      "mode=razorpay_test",
      {
        policy_id: targetPolicy.id,
        mode: "razorpay_test",
        currency: "INR",
        idempotency_key: "live-badmode-probe-01",
      },
    ],
    [
      "client expected_amount=1 override",
      {
        policy_id: targetPolicy.id,
        mode: "simulated_demo",
        currency: "INR",
        expected_amount: 1,
        idempotency_key: "live-override-amt-01",
      },
    ],
    [
      "client user_id override",
      {
        policy_id: targetPolicy.id,
        mode: "simulated_demo",
        currency: "INR",
        user_id: "00000000-0000-4000-8000-000000000000",
        idempotency_key: "live-override-usr-01",
      },
    ],
    [
      "invalid policy_id",
      {
        policy_id: "not-a-uuid",
        mode: "simulated_demo",
        currency: "INR",
        idempotency_key: "live-bad-uuid-probe01",
      },
    ],
  ]) {
    const r = await fetch(payEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    console.log(`CHECK 3 (${label}) -> HTTP ${r.status} code=${j?.error?.code}`);
    assert.equal(r.status, 400, `Expected 400 for ${label}, got ${r.status}`);
    assert.equal(j.success, false);
  }

  // 4. Authenticated simulated_demo payment via mobile service (supabase.functions.invoke)
  const idempotencyKey = generateIdempotencyKey(targetPolicy.id);
  const firstPay = await submitSimulatedDemoPayment({
    policyId: targetPolicy.id,
    idempotencyKey,
    session,
    supabaseClient: userClient,
    isConfigured: true,
  });

  assert.equal(firstPay.ok, true, `Expected firstPay.ok=true, got error=${firstPay.errorCode}/${firstPay.backendCode}`);
  assert.equal(firstPay.payment.mode, "simulated_demo");
  assert.equal(firstPay.payment.currency, "INR");
  assert.equal(firstPay.payment.amount, Number(targetPolicy.premium_amount));
  assert.equal(firstPay.payment.status, "simulated_success");
  assert.ok(firstPay.payment.reference_id.startsWith("SIM-DEMO-"));
  assert.equal(firstPay.payment.is_duplicate, false);
  assert.equal(firstPay.payment.premiums_paid, Number(targetPolicy.premiums_paid) + 1);
  console.log(
    `CHECK 4 — First simulated payment PASS | ref=${firstPay.payment.reference_id} | amount=${firstPay.payment.amount} | paid=${firstPay.payment.premiums_paid} | next_due=${firstPay.payment.next_due_date} | is_duplicate=${firstPay.payment.is_duplicate}`
  );

  // 5. Repeated idempotency key -> no duplicate payment (is_duplicate: true)
  const replayPay = await submitSimulatedDemoPayment({
    policyId: targetPolicy.id,
    idempotencyKey,
    session,
    supabaseClient: userClient,
    isConfigured: true,
  });

  assert.equal(replayPay.ok, true);
  assert.equal(replayPay.payment.is_duplicate, true);
  assert.equal(replayPay.payment.payment_id, firstPay.payment.payment_id);
  assert.equal(replayPay.payment.reference_id, firstPay.payment.reference_id);
  assert.equal(replayPay.payment.premiums_paid, firstPay.payment.premiums_paid);
  console.log(
    `CHECK 5 — Repeated idempotency key PASS | ref=${replayPay.payment.reference_id} | same_payment_id=${replayPay.payment.payment_id === firstPay.payment.payment_id} | is_duplicate=${replayPay.payment.is_duplicate}`
  );

  // 6. Verify DB payments row, policy counts, next_due_date, status, reconciliation, and receipt lookup
  const [polAfterRes, payAfterRes, reconcileLookup] = await Promise.all([
    userClient
      .from("policies")
      .select("id, synthetic_policy_no, premiums_paid, total_premiums, next_due_date, status")
      .eq("id", targetPolicy.id)
      .single(),
    userClient
      .from("payments")
      .select("id, user_id, policy_id, amount, currency, mode, idempotency_key, reference_id, status, is_demo_data, paid_at")
      .eq("user_id", userId)
      .order("paid_at", { ascending: false }),
    fetchPaymentByIdempotencyKey({
      idempotencyKey,
      userId,
      supabaseClient: userClient,
      isConfigured: true,
    }),
  ]);

  assert.equal(polAfterRes.error, null);
  assert.equal(payAfterRes.error, null);
  assert.equal(reconcileLookup.error, null);

  const matchingRows = payAfterRes.data.filter((r) => r.idempotency_key === idempotencyKey);
  assert.equal(matchingRows.length, 1, "Exactly 1 payment row must exist for idempotencyKey");
  assert.equal(matchingRows[0].id, firstPay.payment.payment_id);
  assert.equal(matchingRows[0].reference_id, firstPay.payment.reference_id);

  const expectedPaid = Number(targetPolicy.premiums_paid) + 1;
  const totalPremiums = Number(targetPolicy.total_premiums ?? 0);
  const expectedStatus =
    totalPremiums > 0 && expectedPaid >= totalPremiums ? "Paid up" : "In force";

  assert.equal(polAfterRes.data.premiums_paid, expectedPaid);
  assert.equal(polAfterRes.data.next_due_date, firstPay.payment.next_due_date);
  assert.notEqual(polAfterRes.data.next_due_date, targetPolicy.next_due_date);
  assert.equal(polAfterRes.data.status, expectedStatus);

  assert.equal(reconcileLookup.payment?.id, firstPay.payment.payment_id);

  const resolvedReceipt = resolveReceiptPayment({
    payments: payAfterRes.data,
    paymentId: firstPay.payment.payment_id,
    fallbackPayment: firstPay.payment,
  });
  assert.equal(resolvedReceipt?.id, firstPay.payment.payment_id);
  assert.equal(resolvedReceipt?.reference_id, firstPay.payment.reference_id);

  console.log(
    `CHECK 6 — DB & Receipt Verification PASS | rows_for_key=${matchingRows.length} | paid=${polAfterRes.data.premiums_paid}/${polAfterRes.data.total_premiums} | next_due=${polAfterRes.data.next_due_date} | status=${polAfterRes.data.status} | receipt_ref=${resolvedReceipt.reference_id}`
  );
}

main().catch((err) => {
  console.error("LIVE VERIFICATION FAILED:", err);
  process.exit(1);
});
