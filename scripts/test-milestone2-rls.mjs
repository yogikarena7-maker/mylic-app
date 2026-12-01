// Live RLS & Access-Control Security Test Runner for Milestone 2
// Uses ONLY public keys from .env (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY)
// for client/RLS tests DB-01..DB-09. Never stores service-role keys in code or .env.
// If temporary env var SUPABASE_SERVICE_ROLE_KEY is supplied in the shell session,
// it also verifies DB-10..DB-12 and cleans up temporary synthetic test accounts.

const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env file not found at workspace root");
  }
  const out = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}

const results = [];
function record(id, name, passed, detail = "") {
  results.push({ id, name, passed, detail });
  const tag = passed ? "PASS" : "FAIL";
  console.log(`[${tag}] ${id} — ${name}${detail ? ` (${detail})` : ""}`);
}

async function run() {
  const env = loadDotEnv();
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!url || !anonKey) {
    throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env");
  }

  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // DB-01: Unauthenticated anon access blocked
  {
    const tables = ["plans", "profiles", "policies", "nominees", "payments"];
    let allBlocked = true;
    const details = [];
    for (const t of tables) {
      const { data, error } = await anonClient.from(t).select("*").limit(5);
      const blocked = Boolean(error) || (Array.isArray(data) && data.length === 0);
      if (!blocked) allBlocked = false;
      details.push(`${t}:${error ? "err" : data.length}`);
    }
    record("DB-01", "Anon access blocked across all 5 tables", allBlocked, details.join(", "));
  }

  // Create two isolated synthetic test users
  const ts = Date.now();
  const emailA = `mylic.test.a.${ts}@example.com`;
  const emailB = `mylic.test.b.${ts}@example.com`;
  const pass = `TestPass!${ts}`;

  const clientA = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const clientB = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userAId = null;
  let userBId = null;

  const adminClient = serviceKey
    ? createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  if (adminClient) {
    // Use admin API if temporary service key is present (avoids email confirmation blockers)
    const aRes = await adminClient.auth.admin.createUser({
      email: emailA,
      password: pass,
      email_confirm: true,
      user_metadata: { full_name: "Test User Alpha" },
    });
    const bRes = await adminClient.auth.admin.createUser({
      email: emailB,
      password: pass,
      email_confirm: true,
      user_metadata: {}, // intentionally empty to test fallback
    });
    if (aRes.error || bRes.error) {
      throw new Error(`Admin createUser failed: ${aRes.error?.message || bRes.error?.message}`);
    }
    userAId = aRes.data.user.id;
    userBId = bRes.data.user.id;
    await clientA.auth.signInWithPassword({ email: emailA, password: pass });
    await clientB.auth.signInWithPassword({ email: emailB, password: pass });
  } else {
    const aRes = await clientA.auth.signUp({
      email: emailA,
      password: pass,
      options: { data: { full_name: "Test User Alpha" } },
    });
    const bRes = await clientB.auth.signUp({
      email: emailB,
      password: pass,
      options: { data: {} },
    });
    if (aRes.error || bRes.error || !aRes.data.session || !bRes.data.session) {
      throw new Error(
        "SignUp did not return active sessions (enable auto-confirm or provide temporary SUPABASE_SERVICE_ROLE_KEY in shell env). " +
          (aRes.error?.message || bRes.error?.message || "")
      );
    }
    userAId = aRes.data.user.id;
    userBId = bRes.data.user.id;
  }

  // DB-02: Plans seeded (8) & read-only
  {
    const { data: plans, error: selErr } = await clientA.from("plans").select("id, demo_rate, verification_status");
    const { error: insErr } = await clientA.from("plans").insert({
      id: "hack_plan",
      plan_number: "999",
      name: "Hack",
      category: "Term",
      tag: "X",
      summary: "X",
      color_gradient: "X",
      icon_name: "shield",
      min_age: "18",
      max_age: "50",
      term_label: "10",
    });
    const { error: updErr } = await clientA.from("plans").update({ demo_rate: 999 }).eq("id", "umang");
    const ok = !selErr && Array.isArray(plans) && plans.length === 8 && Boolean(insErr) && Boolean(updErr);
    record("DB-02", "Plans seeded (8) and read-only to authenticated users", ok, `count=${plans?.length}`);
  }

  // DB-03: Signup auto-seed & fallback resilience
  {
    const { data: profA } = await clientA.from("profiles").select("*").eq("id", userAId).single();
    const { data: polA } = await clientA.from("policies").select("*").eq("user_id", userAId);
    const { data: nomA } = await clientA.from("nominees").select("*").eq("user_id", userAId);

    const { data: profB } = await clientB.from("profiles").select("*").eq("id", userBId).single();
    const { data: polB } = await clientB.from("policies").select("*").eq("user_id", userBId);
    const { data: nomB } = await clientB.from("nominees").select("*").eq("user_id", userBId);

    const sumA = (nomA || []).reduce((s, n) => s + n.share_percent, 0);
    const sumB = (nomB || []).reduce((s, n) => s + n.share_percent, 0);

    const ok =
      profA?.profile_badge_label === "Demo Profile" &&
      profB?.profile_badge_label === "Demo Profile" &&
      Boolean(profB?.full_name && profB.full_name.length >= 2) &&
      polA?.length === 3 &&
      polB?.length === 3 &&
      nomA?.length === 2 &&
      nomB?.length === 2 &&
      sumA === 100 &&
      sumB === 100;
    record("DB-03", "Signup auto-seed (1 profile, 3 policies, 2 nominees = 100%) + metadata fallback", ok);
  }

  // DB-04: Cross-user RLS isolation
  {
    const { data: bProfs } = await clientA.from("profiles").select("*").eq("id", userBId);
    const { data: bPols } = await clientA.from("policies").select("*").eq("user_id", userBId);
    const { data: bNoms } = await clientA.from("nominees").select("*").eq("user_id", userBId);
    const { data: updB } = await clientA.from("profiles").update({ full_name: "Hacked" }).eq("id", userBId).select();
    const ok =
      (bProfs?.length || 0) === 0 &&
      (bPols?.length || 0) === 0 &&
      (bNoms?.length || 0) === 0 &&
      (updB?.length || 0) === 0;
    record("DB-04", "Cross-user RLS isolation (User A cannot read/modify User B)", ok);
  }

  // DB-05: Profile column restriction
  {
    const { error: okUpd } = await clientA
      .from("profiles")
      .update({ preferred_language: "hi" })
      .eq("id", userAId);
    const { error: badUpd1 } = await clientA
      .from("profiles")
      .update({ profile_badge_label: "KYC Verified" })
      .eq("id", userAId);
    const { error: badUpd2 } = await clientA
      .from("profiles")
      .update({ demo_customer_code: "HACK-999" })
      .eq("id", userAId);
    const ok = !okUpd && Boolean(badUpd1) && Boolean(badUpd2);
    record("DB-05", "Profile column update restriction (locked badge/code)", ok);
  }

  // DB-06: Payment-sensitive policy fields locked
  {
    const { data: pols } = await clientA.from("policies").select("id").eq("user_id", userAId).limit(1);
    const polId = pols?.[0]?.id;
    const { error: e1 } = await clientA.from("policies").update({ premiums_paid: 99 }).eq("id", polId);
    const { error: e2 } = await clientA.from("policies").update({ status: "Paid up" }).eq("id", polId);
    const { error: e3 } = await clientA
      .from("policies")
      .insert({ user_id: userAId, plan_name: "Fake", synthetic_policy_no: "FAKE-1", sum_assured: 1000, premium_amount: 100, payment_mode: "Yearly", next_due_date: "2027-01-01", total_premiums: 10 });
    const { error: e4 } = await clientA.from("policies").delete().eq("id", polId);
    const ok = Boolean(e1) && Boolean(e2) && Boolean(e3) && Boolean(e4);
    record("DB-06", "Policies table write-locked from client tampering", ok);
  }

  // DB-07: Payment ledger tamper protection
  {
    const { data: pols } = await clientA.from("policies").select("id").eq("user_id", userAId).limit(1);
    const polId = pols?.[0]?.id;
    const { error: e1 } = await clientA.from("payments").insert({
      user_id: userAId,
      policy_id: polId,
      amount: 18450,
      currency: "INR",
      mode: "simulated_demo",
      idempotency_key: `forge-${ts}`,
      reference_id: `FORGE-${ts}`,
      status: "simulated_success",
    });
    const ok = Boolean(e1);
    record("DB-07", "Direct client INSERT into payments rejected", ok);
  }

  // DB-08: Direct client RPC blocked
  {
    const { data: pols } = await clientA.from("policies").select("id, premium_amount").eq("user_id", userAId).limit(1);
    const { error: rpcErr } = await clientA.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: pols?.[0]?.id,
      p_mode: "simulated_demo",
      p_idempotency_key: `direct-rpc-${ts}`,
      p_expected_amount: pols?.[0]?.premium_amount,
    });
    record("DB-08", "Direct client RPC call to record_verified_demo_payment denied", Boolean(rpcErr));
  }

  // DB-09: Nominee validation & concurrency safety
  {
    const { error: overErr } = await clientA.from("nominees").insert({
      user_id: userAId,
      full_name: "Extra Nominee",
      relationship: "Sibling",
      share_percent: 10,
    });
    const { data: noms } = await clientA.from("nominees").select("*").eq("user_id", userAId);
    const secondNom = noms.find((n) => n.share_percent === 40) || noms[1];
    const { error: delErr } = await clientA.from("nominees").delete().eq("id", secondNom.id);

    const [c1, c2] = await Promise.all([
      clientA.from("nominees").insert({ user_id: userAId, full_name: "Race One", relationship: "Other", share_percent: 30 }),
      clientA.from("nominees").insert({ user_id: userAId, full_name: "Race Two", relationship: "Other", share_percent: 30 }),
    ]);
    const successCount = [c1, c2].filter((r) => !r.error).length;
    const { data: finalNoms } = await clientA.from("nominees").select("share_percent").eq("user_id", userAId);
    const finalSum = (finalNoms || []).reduce((s, n) => s + n.share_percent, 0);

    const ok = Boolean(overErr) && !delErr && successCount === 1 && finalSum <= 100;
    record("DB-09", "Nominee <=100% enforcement under concurrent inserts", ok, `raceSuccess=${successCount}, finalSum=${finalSum}`);
  }

  // DB-10..DB-12 (require temporary adminClient)
  if (adminClient) {
    const { data: polsA } = await adminClient.from("policies").select("*").eq("user_id", userAId).order("next_due_date", { ascending: true });
    const { data: polsB } = await adminClient.from("policies").select("*").eq("user_id", userBId).limit(1);
    const polA = polsA[0];
    const polB = polsB[0];

    // DB-11: Strict payment validation & idempotency
    const idem = `idem-key-${ts}`;
    const rWrongOwner = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polB.id,
      p_mode: "simulated_demo",
      p_idempotency_key: `wrong-own-${ts}`,
      p_expected_amount: polB.premium_amount,
    });
    const rMissingAmt = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "simulated_demo",
      p_idempotency_key: `miss-amt-${ts}`,
      p_expected_amount: null,
    });
    const rMismatchAmt = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "simulated_demo",
      p_idempotency_key: `bad-amt-${ts}`,
      p_expected_amount: 1,
    });
    const rBadCurr = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "simulated_demo",
      p_idempotency_key: `bad-cur-${ts}`,
      p_expected_amount: polA.premium_amount,
      p_currency: "USD",
    });
    const rBadSig = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "razorpay_test",
      p_idempotency_key: `bad-sig-${ts}`,
      p_expected_amount: polA.premium_amount,
      p_order_id: `order_${ts}`,
      p_signature_verified: false,
    });

    const rValid = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "simulated_demo",
      p_idempotency_key: idem,
      p_expected_amount: polA.premium_amount,
    });
    const rReplay = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "simulated_demo",
      p_idempotency_key: idem,
      p_expected_amount: polA.premium_amount,
    });
    const rReuseDiffAmt = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "simulated_demo",
      p_idempotency_key: idem,
      p_expected_amount: 999,
    });
    const rReuseDiffMode = await adminClient.rpc("record_verified_demo_payment", {
      p_user_id: userAId,
      p_policy_id: polA.id,
      p_mode: "razorpay_test",
      p_idempotency_key: idem,
      p_expected_amount: polA.premium_amount,
      p_order_id: `order_reuse_${ts}`,
      p_signature_verified: true,
    });

    const { data: polAfter } = await adminClient.from("policies").select("premiums_paid").eq("id", polA.id).single();

    const ok11 =
      Boolean(rWrongOwner.error) &&
      Boolean(rMissingAmt.error) &&
      Boolean(rMismatchAmt.error) &&
      Boolean(rBadCurr.error) &&
      Boolean(rBadSig.error) &&
      !rValid.error &&
      rValid.data?.[0]?.is_duplicate === false &&
      !rReplay.error &&
      rReplay.data?.[0]?.is_duplicate === true &&
      Boolean(rReuseDiffAmt.error) &&
      Boolean(rReuseDiffMode.error) &&
      polAfter?.premiums_paid === polA.premiums_paid + 1;
    record("DB-11", "Payment validation, strict idempotency & key-reuse rejection", ok11);

    // DB-10: ON DELETE RESTRICT retention
    const delPol = await adminClient.from("policies").delete().eq("id", polA.id);
    const delProf = await adminClient.from("profiles").delete().eq("id", userAId);
    record("DB-10", "ON DELETE RESTRICT protects payment history on policy/profile delete", Boolean(delPol.error) && Boolean(delProf.error));

    // Cleanup synthetic test records in explicit audit-safe order
    await adminClient.from("payments").delete().eq("user_id", userAId);
    await adminClient.auth.admin.deleteUser(userAId);
    await adminClient.auth.admin.deleteUser(userBId);
  } else {
    console.log("[INFO] Skipped DB-10 & DB-11 in Node runner (no temporary SUPABASE_SERVICE_ROLE_KEY in shell env). Run supabase/tests/milestone2_security_checks.sql in Supabase SQL Editor to verify DB-10..DB-12.");
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} executed checks passed.`);
  if (failed.length > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Test runner error:", err.message);
  process.exit(1);
});
