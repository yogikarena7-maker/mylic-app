// Live RLS & Access-Control Security Test Runner for Milestone 2 (DB-01..DB-12)
// - Uses ONLY public keys from .env (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY)
//   for anon and authenticated-user JWT tests (DB-01..DB-09).
// - Uses SUPABASE_SERVICE_ROLE_KEY ONLY if supplied via a temporary shell environment variable
//   for admin test-user setup/cleanup, DB-05 payment seeding, and DB-10..DB-11 RPC checks.
// - Never writes service-role keys to .env, source code, logs, or Git.

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const TEST_CATALOG = [
  ["DB-01", "Anonymous access blocked across all 5 tables"],
  ["DB-02", "Authenticated users can read 8 seeded prototype plans"],
  ["DB-03", "Authenticated users cannot insert, update, or delete plans"],
  ["DB-04", "Signup trigger creates profile, 3 synthetic policies, 2 nominees (100%) + fallback"],
  ["DB-05", "Cross-user RLS isolation (incl. User B payment hidden from User A)"],
  ["DB-06", "Protected profile & policy fields (incl. next_due_date & profile DELETE) blocked"],
  ["DB-07", "Direct client INSERT, UPDATE, and DELETE on payments rejected"],
  ["DB-08", "Direct client RPC execution of record_verified_demo_payment denied"],
  ["DB-09", "Nominee <=100% validation & concurrency lock safe"],
  ["DB-10", "Payment validation, ownership & ON DELETE RESTRICT retention"],
  ["DB-11", "Payment idempotency replay & mismatched reuse rejection"],
  ["DB-12", "Seed migration repeatability & plan-data integrity"],
];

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

// Distinguish genuine PostgreSQL/RLS permission denial from generic HTTP 401/API-key errors.
function isDatabasePermissionDenied(error) {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();

  if (
    msg.includes("invalid api key") ||
    msg.includes("no api key") ||
    msg.includes("jwt") ||
    msg.includes("invalid signature")
  ) {
    return false;
  }

  return (
    code === "42501" ||
    msg.includes("permission denied") ||
    msg.includes("insufficient_privilege") ||
    msg.includes("violates row-level security policy")
  );
}

function matchesExpectedError(error, expectedCode, expectedPattern) {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "");
  return code === expectedCode && expectedPattern.test(msg);
}

const recorded = new Map();
function record(id, status, detail = "") {
  const entry = TEST_CATALOG.find(([tid]) => tid === id);
  const name = entry ? entry[1] : id;
  recorded.set(id, { id, name, status, detail });
  console.log(`[${status}] ${id} — ${name}${detail ? ` (${detail})` : ""}`);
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

  // DB-01: Anonymous access must return a genuine DB permission-denied error per table
  {
    const tables = ["plans", "profiles", "policies", "nominees", "payments"];
    const perTable = [];
    let allDenied = true;

    for (const t of tables) {
      const { error } = await anonClient.from(t).select("*").limit(1);
      const denied = isDatabasePermissionDenied(error);
      if (!denied) allDenied = false;
      perTable.push(
        `${t}=${denied ? "PASS" : "FAIL"}(code=${error?.code || "none"}, msg=${error?.message || "no_error"})`
      );
    }

    record("DB-01", allDenied ? "PASS" : "FAIL", perTable.join("; "));
  }

  const ts = Date.now();
  const emailA = `mylic.test.a.${ts}@mylic-academic.dev`;
  const emailB = `mylic.test.b.${ts}@mylic-academic.dev`;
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
  let fatalSetupError = null;
  const cleanupFailures = [];

  try {
    if (adminClient) {
      const aRes = await adminClient.auth.admin.createUser({
        email: emailA,
        password: pass,
        email_confirm: true,
        user_metadata: { full_name: "Test User Alpha" },
      });
      if (aRes.data?.user?.id) userAId = aRes.data.user.id;
      if (aRes.error || !userAId) {
        throw new Error(`Admin createUser A failed: ${aRes.error?.message || "missing user ID"}`);
      }

      const bRes = await adminClient.auth.admin.createUser({
        email: emailB,
        password: pass,
        email_confirm: true,
        user_metadata: {}, // empty metadata tests fallback
      });
      if (bRes.data?.user?.id) userBId = bRes.data.user.id;
      if (bRes.error || !userBId) {
        throw new Error(`Admin createUser B failed: ${bRes.error?.message || "missing user ID"}`);
      }

      const signInARes = await clientA.auth.signInWithPassword({ email: emailA, password: pass });
      if (signInARes.error || !signInARes.data?.session || !signInARes.data?.user?.id) {
        throw new Error(
          `User A signInWithPassword failed: ${signInARes.error?.message || "missing session or user ID"}`
        );
      }

      const signInBRes = await clientB.auth.signInWithPassword({ email: emailB, password: pass });
      if (signInBRes.error || !signInBRes.data?.session || !signInBRes.data?.user?.id) {
        throw new Error(
          `User B signInWithPassword failed: ${signInBRes.error?.message || "missing session or user ID"}`
        );
      }

      userAId = signInARes.data.user.id;
      userBId = signInBRes.data.user.id;
    } else {
      const aRes = await clientA.auth.signUp({
        email: emailA,
        password: pass,
        options: { data: { full_name: "Test User Alpha" } },
      });
      if (aRes.data?.user?.id) userAId = aRes.data.user.id;

      const bRes = await clientB.auth.signUp({
        email: emailB,
        password: pass,
        options: { data: {} },
      });
      if (bRes.data?.user?.id) userBId = bRes.data.user.id;

      if (
        aRes.error ||
        bRes.error ||
        !aRes.data?.session ||
        !bRes.data?.session ||
        !userAId ||
        !userBId
      ) {
        const reason = aRes.error?.message || bRes.error?.message || "missing active session or user ID";
        throw new Error(`Authenticated signUp setup incomplete: ${reason}`);
      }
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
      record("DB-02", ok ? "PASS" : "FAIL", `count=${plans?.length ?? 0}`);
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
      const ok =
        isDatabasePermissionDenied(insErr) &&
        isDatabasePermissionDenied(updErr) &&
        isDatabasePermissionDenied(delErr);
      record("DB-03", ok ? "PASS" : "FAIL");
    }

    // DB-04: Signup creates expected profile, 3 synthetic policies, and 2 nominees
    {
      const { data: profA, error: ePA } = await clientA.from("profiles").select("*").eq("id", userAId).single();
      const { data: polA, error: ePolA } = await clientA.from("policies").select("*").eq("user_id", userAId);
      const { data: nomA, error: eNomA } = await clientA.from("nominees").select("*").eq("user_id", userAId);

      const { data: profB, error: ePB } = await clientB.from("profiles").select("*").eq("id", userBId).single();
      const { data: polB, error: ePolB } = await clientB.from("policies").select("*").eq("user_id", userBId);
      const { data: nomB, error: eNomB } = await clientB.from("nominees").select("*").eq("user_id", userBId);

      const sumA = (nomA || []).reduce((s, n) => s + n.share_percent, 0);
      const sumB = (nomB || []).reduce((s, n) => s + n.share_percent, 0);

      const ok =
        !ePA &&
        !ePolA &&
        !eNomA &&
        !ePB &&
        !ePolB &&
        !eNomB &&
        profA?.profile_badge_label === "Demo Profile" &&
        profB?.profile_badge_label === "Demo Profile" &&
        Boolean(profB?.full_name && profB.full_name.length >= 2) &&
        polA?.length === 3 &&
        polB?.length === 3 &&
        nomA?.length === 2 &&
        nomB?.length === 2 &&
        sumA === 100 &&
        sumB === 100;
      record("DB-04", ok ? "PASS" : "FAIL");
    }

    // DB-05: Cross-user isolation — fail on query errors rather than treating null data as 0 rows
    if (adminClient) {
      const { data: polsB, error: polBErr } = await adminClient
        .from("policies")
        .select("id, premium_amount")
        .eq("user_id", userBId)
        .limit(1);
      const polB = polsB?.[0];
      if (polBErr || !polB) {
        record("DB-05", "FAIL", `User B policy missing: ${polBErr?.message || "none"}`);
      } else {
        const seedPayB = await adminClient.rpc("record_verified_demo_payment", {
          p_user_id: userBId,
          p_policy_id: polB.id,
          p_mode: "simulated_demo",
          p_idempotency_key: `userb-cross-check-${ts}`,
          p_expected_amount: polB.premium_amount,
        });
        if (seedPayB.error) {
          record("DB-05", "FAIL", `Failed to seed User B payment: ${seedPayB.error.message}`);
        } else {
          const rProfs = await clientA.from("profiles").select("*").eq("id", userBId);
          const rPols = await clientA.from("policies").select("*").eq("user_id", userBId);
          const rNoms = await clientA.from("nominees").select("*").eq("user_id", userBId);
          const rPaysFilter = await clientA.from("payments").select("*").eq("user_id", userBId);
          const rPaysUnfiltered = await clientA.from("payments").select("*");
          const rBOwnPays = await clientB.from("payments").select("*").eq("user_id", userBId);
          const rUpdB = await clientA
            .from("profiles")
            .update({ full_name: "Hacked" })
            .eq("id", userBId)
            .select();

          const anyQueryError =
            rProfs.error ||
            rPols.error ||
            rNoms.error ||
            rPaysFilter.error ||
            rPaysUnfiltered.error ||
            rBOwnPays.error ||
            rUpdB.error;

          if (anyQueryError) {
            record("DB-05", "FAIL", `Cross-user check query error: ${anyQueryError.message}`);
          } else {
            const ok =
              Array.isArray(rProfs.data) &&
              rProfs.data.length === 0 &&
              Array.isArray(rPols.data) &&
              rPols.data.length === 0 &&
              Array.isArray(rNoms.data) &&
              rNoms.data.length === 0 &&
              Array.isArray(rPaysFilter.data) &&
              rPaysFilter.data.length === 0 &&
              Array.isArray(rPaysUnfiltered.data) &&
              rPaysUnfiltered.data.length === 0 &&
              Array.isArray(rBOwnPays.data) &&
              rBOwnPays.data.length >= 1 &&
              Array.isArray(rUpdB.data) &&
              rUpdB.data.length === 0;
            record("DB-05", ok ? "PASS" : "FAIL", `userBOwnPayments=${rBOwnPays.data.length}`);
          }
        }
      }
    } else {
      record(
        "DB-05",
        "NOT_RUN",
        "Requires temporary SUPABASE_SERVICE_ROLE_KEY to seed User B payment before cross-user read check"
      );
    }

    // DB-06: Verify profile & policy exist first, then verify DB permission denials
    {
      const { data: profRow, error: profSelErr } = await clientA
        .from("profiles")
        .select("id, preferred_language")
        .eq("id", userAId)
        .single();
      const { data: polRows, error: polSelErr } = await clientA
        .from("policies")
        .select("id")
        .eq("user_id", userAId)
        .limit(1);
      const polId = polRows?.[0]?.id;

      if (profSelErr || !profRow?.id || polSelErr || !polId) {
        record(
          "DB-06",
          "FAIL",
          `Expected User A profile or policy missing: ${profSelErr?.message || polSelErr?.message || "not found"}`
        );
      } else {
        const { error: okUpd } = await clientA
          .from("profiles")
          .update({ preferred_language: "hi" })
          .eq("id", userAId);
        const { error: badProf1 } = await clientA
          .from("profiles")
          .update({ profile_badge_label: "KYC Verified" })
          .eq("id", userAId);
        const { error: badProf2 } = await clientA
          .from("profiles")
          .update({ demo_customer_code: "HACK-999" })
          .eq("id", userAId);
        const { error: badProfDel } = await clientA.from("profiles").delete().eq("id", userAId);

        const { error: p1 } = await clientA.from("policies").update({ premiums_paid: 99 }).eq("id", polId);
        const { error: p2 } = await clientA.from("policies").update({ status: "Paid up" }).eq("id", polId);
        const { error: p3 } = await clientA.from("policies").update({ next_due_date: "2099-01-01" }).eq("id", polId);
        const { error: p4 } = await clientA.from("policies").update({ premium_amount: 1 }).eq("id", polId);
        const { error: p5 } = await clientA.from("policies").insert({
          user_id: userAId,
          plan_name: "Fake",
          synthetic_policy_no: "FAKE-1",
          sum_assured: 1000,
          premium_amount: 100,
          payment_mode: "Yearly",
          next_due_date: "2027-01-01",
          total_premiums: 10,
        });
        const { error: p6 } = await clientA.from("policies").delete().eq("id", polId);

        const ok =
          !okUpd &&
          isDatabasePermissionDenied(badProf1) &&
          isDatabasePermissionDenied(badProf2) &&
          isDatabasePermissionDenied(badProfDel) &&
          isDatabasePermissionDenied(p1) &&
          isDatabasePermissionDenied(p2) &&
          isDatabasePermissionDenied(p3) &&
          isDatabasePermissionDenied(p4) &&
          isDatabasePermissionDenied(p5) &&
          isDatabasePermissionDenied(p6);
        record("DB-06", ok ? "PASS" : "FAIL");
      }
    }

    // DB-07: Payment records cannot be directly inserted, updated, or deleted
    {
      const { data: pols, error: polErr } = await clientA
        .from("policies")
        .select("id")
        .eq("user_id", userAId)
        .limit(1);
      const polId = pols?.[0]?.id;
      if (polErr || !polId) {
        record("DB-07", "FAIL", `User A policy missing: ${polErr?.message || "not found"}`);
      } else {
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
        const ok =
          isDatabasePermissionDenied(eIns) &&
          isDatabasePermissionDenied(eUpd) &&
          isDatabasePermissionDenied(eDel);
        record("DB-07", ok ? "PASS" : "FAIL");
      }
    }

    // DB-08: Direct execution of sensitive payment RPC is blocked for ordinary users
    {
      const { data: pols, error: polErr } = await clientA
        .from("policies")
        .select("id, premium_amount")
        .eq("user_id", userAId)
        .limit(1);
      if (polErr || !pols?.[0]?.id) {
        record("DB-08", "FAIL", `User A policy missing: ${polErr?.message || "not found"}`);
      } else {
        const { error: rpcErr } = await clientA.rpc("record_verified_demo_payment", {
          p_user_id: userAId,
          p_policy_id: pols[0].id,
          p_mode: "simulated_demo",
          p_idempotency_key: `direct-rpc-${ts}`,
          p_expected_amount: pols[0].premium_amount,
        });
        record("DB-08", isDatabasePermissionDenied(rpcErr) ? "PASS" : "FAIL", rpcErr?.message || "");
      }
    }

    // DB-09: Nominee overflow must fail with PostgreSQL constraint code 23514 / share message
    {
      const { error: overErr } = await clientA.from("nominees").insert({
        user_id: userAId,
        full_name: "Extra Nominee",
        relationship: "Sibling",
        share_percent: 10,
      });
      const overflowRejected = matchesExpectedError(overErr, "23514", /cannot exceed 100%/i);

      const { data: noms, error: nomSelErr } = await clientA.from("nominees").select("*").eq("user_id", userAId);
      const secondNom = noms?.find((n) => n.share_percent === 40) || noms?.[1];
      if (nomSelErr || !secondNom) {
        record("DB-09", "FAIL", `Missing starter nominee for delete/race test: ${nomSelErr?.message || "not found"}`);
      } else {
        const { error: delErr } = await clientA.from("nominees").delete().eq("id", secondNom.id);

        const [c1, c2] = await Promise.all([
          clientA.from("nominees").insert({ user_id: userAId, full_name: "Race One", relationship: "Other", share_percent: 30 }),
          clientA.from("nominees").insert({ user_id: userAId, full_name: "Race Two", relationship: "Other", share_percent: 30 }),
        ]);
        const successes = [c1, c2].filter((r) => !r.error);
        const failures = [c1, c2].filter((r) => Boolean(r.error));
        const raceFailureMatches =
          failures.length === 1 && matchesExpectedError(failures[0].error, "23514", /cannot exceed 100%/i);

        const { data: finalNoms, error: finErr } = await clientA.from("nominees").select("share_percent").eq("user_id", userAId);
        const finalSum = (finalNoms || []).reduce((s, n) => s + n.share_percent, 0);

        const ok =
          overflowRejected &&
          !delErr &&
          !finErr &&
          successes.length === 1 &&
          raceFailureMatches &&
          finalSum <= 100;
        record(
          "DB-09",
          ok ? "PASS" : "FAIL",
          `overflowRejected=${overflowRejected}, raceSuccess=${successes.length}, raceRejected23514=${raceFailureMatches}, finalSum=${finalSum}`
        );
      }
    }

    // DB-10..DB-11 require temporary SUPABASE_SERVICE_ROLE_KEY in shell env
    if (adminClient) {
      const { data: polsA, error: polAErr } = await adminClient
        .from("policies")
        .select("*")
        .eq("user_id", userAId)
        .order("next_due_date", { ascending: true });
      const { data: polsB, error: polBErr } = await adminClient
        .from("policies")
        .select("*")
        .eq("user_id", userBId)
        .limit(1);
      const polA = polsA?.[0];
      const polB = polsB?.[0];

      if (polAErr || polBErr || !polA || !polB) {
        record("DB-10", "FAIL", "Test policies missing");
        record("DB-11", "FAIL", "Test policies missing");
      } else {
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

        const checks10 = {
          wrongOwner: matchesExpectedError(rWrongOwner.error, "42501", /not owned by authenticated user/i),
          missingAmt: matchesExpectedError(rMissingAmt.error, "22023", /expected_amount is required/i),
          mismatchAmt: matchesExpectedError(rMismatchAmt.error, "22023", /amount mismatch/i),
          badCurr: matchesExpectedError(rBadCurr.error, "22023", /unsupported currency/i),
          badSig: matchesExpectedError(rBadSig.error, "42501", /signature verification failed/i),
          validPay: !rValid.error && rValid.data?.[0]?.is_duplicate === false,
          restrictPol: matchesExpectedError(delPol.error, "23503", /foreign key|payments/i),
          restrictProf: matchesExpectedError(delProf.error, "23503", /foreign key|payments/i),
        };
        const failed10 = Object.entries(checks10)
          .filter(([, v]) => !v)
          .map(([k]) => k);
        record(
          "DB-10",
          failed10.length === 0 ? "PASS" : "FAIL",
          failed10.length ? `Failed checks: ${failed10.join(", ")}` : ""
        );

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

        const { data: polAfter, error: polAfterErr } = await adminClient
          .from("policies")
          .select("premiums_paid")
          .eq("id", polA.id)
          .single();

        const checks11 = {
          rep1: !rep1.error && rep1.data?.[0]?.is_duplicate === true,
          rep2: !rep2.error && rep2.data?.[0]?.is_duplicate === true,
          reuseDiffAmt: matchesExpectedError(rReuseDiffAmt.error, "22023", /amount mismatch/i),
          reuseDiffMode: matchesExpectedError(rReuseDiffMode.error, "23505", /different request details/i),
          singleIncrement: !polAfterErr && polAfter?.premiums_paid === polA.premiums_paid + 1,
        };
        const failed11 = Object.entries(checks11)
          .filter(([, v]) => !v)
          .map(([k]) => k);
        record(
          "DB-11",
          failed11.length === 0 ? "PASS" : "FAIL",
          failed11.length ? `Failed checks: ${failed11.join(", ")}` : ""
        );
      }
    } else {
      record("DB-10", "NOT_RUN", "Requires temporary SUPABASE_SERVICE_ROLE_KEY in shell env");
      record("DB-11", "NOT_RUN", "Requires temporary SUPABASE_SERVICE_ROLE_KEY in shell env");
    }

    // DB-12 cannot be genuinely verified over PostgREST without executing SQL seed migration logic
    record(
      "DB-12",
      "NOT_RUN",
      "Requires SQL execution via supabase/tests/milestone2_security_checks.sql"
    );
  } catch (err) {
    fatalSetupError = err;
    console.error("Setup/execution aborted:", err.message);
  } finally {
    if (adminClient) {
      for (const uid of [userAId, userBId]) {
        if (!uid) continue;
        try {
          // Do not attempt direct PostgREST DELETE on public.payments; service_role intentionally
          // has no DELETE privilege on the immutable payments ledger.
          // If no payments were recorded for uid, deleteUser cascades profiles/policies/nominees cleanly.
          // If synthetic payments were recorded (ON DELETE RESTRICT), clean them up using
          // supabase/tests/cleanup_synthetic_test_data.sql as a privileged administrator.
          const { error: delUserErr } = await adminClient.auth.admin.deleteUser(uid);
          if (delUserErr) {
            cleanupFailures.push(
              `auth.admin.deleteUser for ${uid}: ${delUserErr.message} (if synthetic payments exist, run supabase/tests/cleanup_synthetic_test_data.sql as admin)`
            );
          }
        } catch (cleanupErr) {
          cleanupFailures.push(`exception cleaning ${uid}: ${cleanupErr.message}`);
        }
      }
    } else if (userAId || userBId) {
      cleanupFailures.push(
        "Synthetic users created via public signUp cannot be deleted without temporary SUPABASE_SERVICE_ROLE_KEY"
      );
    }

    for (const [id] of TEST_CATALOG) {
      if (!recorded.has(id)) {
        record(
          id,
          "NOT_RUN",
          fatalSetupError ? `Aborted: ${fatalSetupError.message}` : "Not executed"
        );
      }
    }
  }

  const all = Array.from(recorded.values());
  const passed = all.filter((r) => r.status === "PASS").length;
  const failed = all.filter((r) => r.status === "FAIL").length;
  const notRun = all.filter((r) => r.status === "NOT_RUN").length;

  console.log(`\nSummary: PASS=${passed}, FAIL=${failed}, NOT_RUN=${notRun} (total=${all.length})`);
  if (cleanupFailures.length > 0) {
    console.error("Cleanup status: FAILED");
    for (const f of cleanupFailures) {
      console.error(` - ${f}`);
    }
  } else {
    console.log("Cleanup status: CLEAN");
  }

  if (failed > 0 || fatalSetupError || cleanupFailures.length > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Test runner error:", err.message);
  process.exit(1);
});
