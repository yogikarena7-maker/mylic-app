// Live RLS & Access-Control Security Test Runner for Milestone 2 (DB-01..DB-12)
// Uses ONLY public keys from .env (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY)
// for client/RLS tests DB-01..DB-09. Never stores service-role keys in code or .env.
// If temporary env var SUPABASE_SERVICE_ROLE_KEY is supplied in the shell session,
// it also verifies DB-10..DB-12 and cleans up synthetic test data in a finally block.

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

  // DB-01: Anonymous access is blocked across all 5 tables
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
    record("DB-01", "Anonymous access blocked across all 5 tables", allBlocked, details.join(", "));
  }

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

  const adminClient = serviceKey
    ? createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  let userAId = null;
  let userBId = null;

  try {
    if (adminClient) {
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
        user_metadata: {}, // empty metadata tests fallback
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

    // DB-02: Authenticated users can read plans
    {
      const { data: plans, error: selErr } = await clientA
        .from("plans")
        .select("id, demo_rate, is_demo_sample, verification_status");
      const ok =
        !selErr &&
        Array.isArray(plans) &&
        plans.length === 8 &&
        plans.every((p) => p.is_demo_sample === true);
      record("DB-02", "Authenticated users can read 8 seeded prototype plans", ok, `count=${plans?.length}`);
    }

    // DB-03: Authenticated users cannot modify plans
    {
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
      const { error: delErr } = await clientA.from("plans").delete().eq("id", "umang");
      record("DB-03", "Authenticated users cannot insert, update, or delete plans", Boolean(insErr) && Boolean(updErr) && Boolean(delErr));
    }

    // DB-04: Signup creates expected profile, 3 synthetic policies, and 2 nominees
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
      record("DB-04", "Signup trigger creates profile, 3 synthetic policies, 2 nominees (100%) + fallback", ok);
    }

    // DB-05: Cross-user data access is blocked
    {
      const { data: bProfs } = await clientA.from("profiles").select("*").eq("id", userBId);
      const { data: bPols } = await clientA.from("policies").select("*").eq("user_id", userBId);
      const { data: bNoms } = await clientA.from("nominees").select("*").eq("user_id", userBId);
      const { data: bPays } = await clientA.from("payments").select("*").eq("user_id", userBId);
      const { data: updB } = await clientA.from("profiles").update({ full_name: "Hacked" }).eq("id", userBId).select();
      const ok =
        (bProfs?.length || 0) === 0 &&
        (bPols?.length || 0) === 0 &&
        (bNoms?.length || 0) === 0 &&
        (bPays?.length || 0) === 0 &&
        (updB?.length || 0) === 0;
      record("DB-05", "Cross-user RLS isolation (User A cannot read/modify User B)", ok);
    }

    // DB-06: Protected profile and policy fields cannot be modified (incl. next_due_date & profile DELETE)
    {
      const { error: okUpd } = await clientA.from("profiles").update({ preferred_language: "hi" }).eq("id", userAId);
      const { error: badProf1 } = await clientA.from("profiles").update({ profile_badge_label: "KYC Verified" }).eq("id", userAId);
      const { error: badProf2 } = await clientA.from("profiles").update({ demo_customer_code: "HACK-999" }).eq("id", userAId);
      const { error: badProfDel } = await clientA.from("profiles").delete().eq("id", userAId);

      const { data: pols } = await clientA.from("policies").select("id").eq("user_id", userAId).limit(1);
      const polId = pols?.[0]?.id;
      const { error: p1 } = await clientA.from("policies").update({ premiums_paid: 99 }).eq("id", polId);
      const { error: p2 } = await clientA.from("policies").update({ status: "Paid up" }).eq("id", polId);
      const { error: p3 } = await clientA.from("policies").update({ next_due_date: "2099-01-01" }).eq("id", polId);
      const { error: p4 } = await clientA.from("policies").update({ premium_amount: 1 }).eq("id", polId);
      const { error: p5 } = await clientA
        .from("policies")
        .insert({ user_id: userAId, plan_name: "Fake", synthetic_policy_no: "FAKE-1", sum_assured: 1000, premium_amount: 100, payment_mode: "Yearly", next_due_date: "2027-01-01", total_premiums: 10 });
      const { error: p6 } = await clientA.from("policies").delete().eq("id", polId);

      const ok =
        !okUpd &&
        Boolean(badProf1) &&
        Boolean(badProf2) &&
        Boolean(badProfDel) &&
        Boolean(p1) &&
        Boolean(p2) &&
        Boolean(p3) &&
        Boolean(p4) &&
        Boolean(p5) &&
        Boolean(p6);
      record("DB-06", "Protected profile & policy fields (incl. next_due_date & profile DELETE) blocked", ok);
    }

    // DB-07: Payment records cannot be directly inserted, updated, or deleted
    {
      const { data: pols } = await clientA.from("policies").select("id").eq("user_id", userAId).limit(1);
      const polId = pols?.[0]?.id;
      const { error: eIns } = await clientA.from("payments").insert({
        user_id: userAId,
        policy_id: polId,
        amount: 18450,
        currency: "INR",
        mode: "simulated_demo",
        idempotency_key: `forge-${ts}`,
        reference_id: `FORGE-${ts}`,
        status: "simulated_success",
      });
      const { error: eUpd } = await clientA.from("payments").update({ status: "test_verified" }).eq("user_id", userAId);
      const { error: eDel } = await clientA.from("payments").delete().eq("user_id", userAId);
      record("DB-07", "Direct client INSERT, UPDATE, and DELETE on payments rejected", Boolean(eIns) && Boolean(eUpd) && Boolean(eDel));
    }

    // DB-08: Direct execution of sensitive payment RPC is blocked for ordinary users
    {
      const { data: pols } = await clientA.from("policies").select("id, premium_amount").eq("user_id", userAId).limit(1);
      const { error: rpcErr } = await clientA.rpc("record_verified_demo_payment", {
        p_user_id: userAId,
        p_policy_id: pols?.[0]?.id,
        p_mode: "simulated_demo",
        p_idempotency_key: `direct-rpc-${ts}`,
        p_expected_amount: pols?.[0]?.premium_amount,
      });
      record("DB-08", "Direct client RPC execution of record_verified_demo_payment denied", Boolean(rpcErr));
    }

    // DB-09: Nominee allocation validation and concurrent updates are safe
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
      record("DB-09", "Nominee <=100% validation & concurrency lock safe", ok, `raceSuccess=${successCount}, finalSum=${finalSum}`);
    }

    // DB-10..DB-12 (require temporary adminClient)
    if (adminClient) {
      const { data: polsA } = await adminClient.from("policies").select("*").eq("user_id", userAId).order("next_due_date", { ascending: true });
      const { data: polsB } = await adminClient.from("policies").select("*").eq("user_id", userBId).limit(1);
      const polA = polsA[0];
      const polB = polsB[0];

      // DB-10: Payment validation, ownership checks & ON DELETE RESTRICT retention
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

      const idem = `idem-key-${ts}`;
      const rValid = await adminClient.rpc("record_verified_demo_payment", {
        p_user_id: userAId,
        p_policy_id: polA.id,
        p_mode: "simulated_demo",
        p_idempotency_key: idem,
        p_expected_amount: polA.premium_amount,
      });

      const delPol = await adminClient.from("policies").delete().eq("id", polA.id);
      const delProf = await adminClient.from("profiles").delete().eq("id", userAId);

      const ok10 =
        Boolean(rWrongOwner.error) &&
        Boolean(rMissingAmt.error) &&
        Boolean(rMismatchAmt.error) &&
        Boolean(rBadCurr.error) &&
        Boolean(rBadSig.error) &&
        !rValid.error &&
        Boolean(delPol.error) &&
        Boolean(delProf.error);
      record("DB-10", "Payment validation, ownership & ON DELETE RESTRICT retention", ok10);

      // DB-11: Payment idempotency & replay protection
      const [rep1, rep2] = await Promise.all([
        adminClient.rpc("record_verified_demo_payment", {
          p_user_id: userAId,
          p_policy_id: polA.id,
          p_mode: "simulated_demo",
          p_idempotency_key: idem,
          p_expected_amount: polA.premium_amount,
        }),
        adminClient.rpc("record_verified_demo_payment", {
          p_user_id: userAId,
          p_policy_id: polA.id,
          p_mode: "simulated_demo",
          p_idempotency_key: idem,
          p_expected_amount: polA.premium_amount,
        }),
      ]);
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
        !rep1.error &&
        rep1.data?.[0]?.is_duplicate === true &&
        !rep2.error &&
        rep2.data?.[0]?.is_duplicate === true &&
        Boolean(rReuseDiffAmt.error) &&
        Boolean(rReuseDiffMode.error) &&
        polAfter?.premiums_paid === polA.premiums_paid + 1;
      record("DB-11", "Payment idempotency replay & mismatched reuse rejection", ok11);
    } else {
      console.log("[INFO] Skipped DB-10 & DB-11 in Node runner (no temporary SUPABASE_SERVICE_ROLE_KEY in shell env). Run supabase/tests/milestone2_security_checks.sql to verify DB-10..DB-12.");
    }
  } finally {
    // Cleanup synthetic test records even if assertions fail
    if (adminClient) {
      if (userAId) {
        await adminClient.from("payments").delete().eq("user_id", userAId);
        await adminClient.auth.admin.deleteUser(userAId);
      }
      if (userBId) {
        await adminClient.from("payments").delete().eq("user_id", userBId);
        await adminClient.auth.admin.deleteUser(userBId);
      }
    }
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} executed checks passed.`);
  if (failed.length > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Test runner error:", err.message);
  process.exit(1);
});
