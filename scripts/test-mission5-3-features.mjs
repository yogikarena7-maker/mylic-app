#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { buildNotificationFeed } from "../src/utils/notificationFeed.js";
import {
  buildPolicyStatement,
  formatPolicyStatementShareText,
} from "../src/utils/policyStatement.js";
import {
  MAX_MITRA_PERSISTED_MESSAGES,
  createMitraChatStore,
  sanitizePersistedMessages,
} from "../src/utils/mitraChatStore.js";
import {
  MYLIC_REMINDER_SOURCE,
  buildReminderSchedulePlan,
  syncPolicyRemindersWithAdapter,
} from "../src/utils/reminderPlan.js";
import {
  POLICY_ADD_ERROR_CODES,
  createSyntheticDemoPolicy,
  estimateDemoPremium,
} from "../src/services/policyService.js";

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    async getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    async setItem(k, v) {
      map.set(k, String(v));
    },
    async removeItem(k) {
      map.delete(k);
    },
  };
}

test("1. Home Notification Feed ranks overdue/due_soon alerts, excludes Paid up, and links recent payments", () => {
  const now = new Date("2026-12-03T10:00:00Z");
  const policies = [
    {
      id: "pol-1",
      plan_name: "LIC's New Jeevan Anand",
      synthetic_policy_no: "DEMO-AN-01",
      premium_amount: 18450,
      next_due_date: "2026-12-10", // +7 days -> due_soon
      premiums_paid: 9,
      total_premiums: 21,
      status: "Due soon",
    },
    {
      id: "pol-2",
      plan_name: "LIC's Jeevan Umang",
      synthetic_policy_no: "DEMO-UM-02",
      premium_amount: 2240,
      next_due_date: "2026-12-01", // -2 days -> overdue
      premiums_paid: 46,
      total_premiums: 180,
      status: "In force",
    },
    {
      id: "pol-3",
      plan_name: "LIC's New Tech-Term",
      synthetic_policy_no: "DEMO-TT-03",
      premium_amount: 9876,
      next_due_date: "2026-12-20",
      premiums_paid: 30,
      total_premiums: 30,
      status: "Paid up", // Excluded
    },
  ];
  const payments = [
    {
      id: "pay-1",
      policy_id: "pol-1",
      reference_id: "SIM-DEMO-ABC1",
      amount: 18450,
      paid_at: "2026-12-03T09:00:00Z",
    },
  ];

  const feed = buildNotificationFeed({
    policies,
    payments,
    remindersEnabled: true,
    nowDate: now,
  });

  assert.equal(feed.dueAlerts.length, 2);
  assert.equal(feed.dueAlerts[0].policyId, "pol-2");
  assert.equal(feed.dueAlerts[0].type, "overdue");
  assert.equal(feed.dueAlerts[1].policyId, "pol-1");
  assert.equal(feed.dueAlerts[1].type, "due_soon");
  assert.equal(feed.unreadBadgeCount, 2);
  assert.equal(feed.paymentAlerts.length, 1);
  assert.equal(feed.paymentAlerts[0].referenceId, "SIM-DEMO-ABC1");
});

test("2. Policy Statement aggregates totals, ledger rows, and formats non-tax share text", () => {
  const statement = buildPolicyStatement({
    profile: { full_name: "Asha Demo", demo_customer_code: "DEMO-1234" },
    policies: [
      {
        id: "pol-1",
        plan_name: "LIC's New Jeevan Anand",
        synthetic_policy_no: "DEMO-AN-01",
        sum_assured: 1000000,
        premium_amount: 18450,
        payment_mode: "Yearly",
        next_due_date: "2026-12-15",
        premiums_paid: 9,
        total_premiums: 21,
        status: "Due soon",
      },
      {
        id: "pol-2",
        plan_name: "LIC's Jeevan Umang",
        synthetic_policy_no: "DEMO-UM-02",
        sum_assured: 500000,
        premium_amount: 2240,
        payment_mode: "Monthly",
        next_due_date: "2027-01-10",
        premiums_paid: 46,
        total_premiums: 180,
        status: "In force",
      },
    ],
    payments: [
      {
        id: "pay-1",
        policy_id: "pol-1",
        reference_id: "SIM-DEMO-XYZ9",
        amount: 18450,
        currency: "INR",
        mode: "simulated_demo",
        status: "simulated_success",
        paid_at: "2026-12-03T12:00:00Z",
      },
    ],
    generatedAt: new Date("2026-12-03T00:00:00Z"),
  });

  assert.equal(statement.totalCoverINR, 1500000);
  assert.equal(statement.policyCount, 2);
  assert.equal(statement.totalRecordedDemoPaidINR, 18450);
  assert.equal(statement.totalPaymentsCount, 1);

  const shareText = formatPolicyStatementShareText(statement);
  assert.ok(shareText.includes("Not valid for tax (Section 80C)"));
  assert.ok(shareText.includes("SIM-DEMO-XYZ9"));
  assert.ok(shareText.includes("DEMO-AN-01"));
});

test("3. Mitra Chat Store persists across app restarts, isolates per user, and filters transient items", async () => {
  const storage = createMockStorage();
  const storeA1 = createMitraChatStore({ storage, userId: "user-a" });

  await storeA1.saveHistory([
    { id: "welcome", from: "ai", text: "Welcome" },
    { id: "u1", from: "me", text: "What is grace period?" },
    { id: "typing", typing: true },
    { id: "err1", from: "ai", text: "Failed", isError: true },
    {
      id: "a1",
      from: "ai",
      text: "Standard grace period is 30 days.",
      grounded: true,
      sources: [
        { title: "IRDAI Guide", source_url: "https://policyholder.gov.in" },
        { title: "Bad", source_url: "javascript:alert(1)" },
      ],
    },
  ]);

  // Simulate cold app restart
  const storeA2 = createMitraChatStore({ storage, userId: "user-a" });
  const restored = await storeA2.loadHistory();
  assert.equal(restored.length, 2);
  assert.equal(restored[0].id, "u1");
  assert.equal(restored[1].id, "a1");
  assert.equal(restored[1].sources.length, 2);
  assert.equal(restored[1].sources[1].source_url, null);

  // User B is completely isolated
  const storeB = createMitraChatStore({ storage, userId: "user-b" });
  assert.equal((await storeB.loadHistory()).length, 0);

  // Cap test (>60 messages truncated to last 60)
  const many = Array.from({ length: 75 }, (_, idx) => ({
    id: `m-${idx}`,
    from: idx % 2 === 0 ? "me" : "ai",
    text: `Msg ${idx}`,
  }));
  const sanitized = sanitizePersistedMessages(many);
  assert.equal(sanitized.length, MAX_MITRA_PERSISTED_MESSAGES);
  assert.equal(sanitized[0].id, "m-15");

  await storeA2.clearHistory();
  assert.equal((await storeA2.loadHistory()).length, 0);
});

test("4. Local Reminders schedule privacy-safe future triggers, replace cleanly, and handle denied/Expo Go states", async () => {
  const now = new Date(2026, 11, 3, 10, 0, 0); // Dec 3, 2026 local 10:00
  const policies = [
    {
      id: "pol-due",
      plan_name: "LIC's New Jeevan Anand",
      synthetic_policy_no: "DEMO-SECRET-99",
      next_due_date: "2026-12-15",
      premiums_paid: 9,
      total_premiums: 21,
      status: "Due soon",
    },
    {
      id: "pol-paid",
      plan_name: "LIC's Jeevan Umang",
      synthetic_policy_no: "DEMO-PAID-01",
      next_due_date: "2026-12-20",
      premiums_paid: 20,
      total_premiums: 20,
      status: "Paid up",
    },
  ];

  const plan = buildReminderSchedulePlan({
    policies,
    remindersEnabled: true,
    language: "hi",
    nowDate: now,
  });
  assert.equal(plan.length, 2); // Dec 8 (7d before) & Dec 14 (1d before)
  // Privacy: synthetic policy number must not appear in lock-screen notification body
  assert.equal(plan[0].body.includes("DEMO-SECRET-99"), false);
  assert.ok(plan[0].body.includes("LIC's New Jeevan Anand"));

  const cancelled = [];
  const scheduled = [];
  const mockApi = {
    SchedulableTriggerInputTypes: { DATE: "date" },
    AndroidImportance: { DEFAULT: 3 },
    async setNotificationChannelAsync() {},
    async getAllScheduledNotificationsAsync() {
      return [
        { identifier: "old-mylic-1", content: { data: { source: MYLIC_REMINDER_SOURCE } } },
        { identifier: "other-app-1", content: { data: { source: "other" } } },
      ];
    },
    async cancelScheduledNotificationAsync(id) {
      cancelled.push(id);
    },
    async getPermissionsAsync() {
      return { granted: true, status: "granted" };
    },
    async scheduleNotificationAsync(req) {
      scheduled.push(req);
    },
  };

  const syncOn = await syncPolicyRemindersWithAdapter({
    notificationsApi: mockApi,
    policies,
    remindersEnabled: true,
    language: "en",
    isAndroid: true,
    nowDate: now,
  });
  assert.equal(syncOn.ok, true);
  assert.equal(syncOn.cancelledCount, 1);
  assert.deepEqual(cancelled, ["old-mylic-1"]);
  assert.equal(syncOn.scheduledCount, 2);

  // Denied permissions never crash
  const deniedSync = await syncPolicyRemindersWithAdapter({
    notificationsApi: {
      ...mockApi,
      async getPermissionsAsync() {
        return { granted: false, status: "denied" };
      },
      async requestPermissionsAsync() {
        return { granted: false, status: "denied" };
      },
    },
    policies,
    remindersEnabled: true,
    requestPermissionsIfNeeded: true,
    nowDate: now,
  });
  assert.equal(deniedSync.ok, false);
  assert.equal(deniedSync.permissionStatus, "denied");

  // Toggle Off / Logout cancels MyLIC reminders without touching other-app notifications
  cancelled.length = 0;
  scheduled.length = 0;
  const syncOff = await syncPolicyRemindersWithAdapter({
    notificationsApi: mockApi,
    policies,
    remindersEnabled: false,
    nowDate: now,
  });
  assert.equal(syncOff.ok, true);
  assert.equal(syncOff.permissionStatus, "disabled");
  assert.equal(syncOff.cancelledCount, 1);
  assert.deepEqual(cancelled, ["old-mylic-1"]);
  assert.equal(syncOff.scheduledCount, 0);

  // Payment completion marking policy Paid up cancels old due reminders and schedules 0 new ones
  cancelled.length = 0;
  const syncPaidUp = await syncPolicyRemindersWithAdapter({
    notificationsApi: mockApi,
    policies: policies.map((p) => ({ ...p, status: "Paid up", premiums_paid: p.total_premiums })),
    remindersEnabled: true,
    nowDate: now,
  });
  assert.equal(syncPaidUp.ok, true);
  assert.equal(syncPaidUp.cancelledCount, 1);
  assert.equal(syncPaidUp.scheduledCount, 0);
});

test("5. Add Synthetic Demo Policy service validates inputs, calls SECURITY DEFINER RPC, and maps errors", async () => {
  const calls = [];
  const mockSb = {
    async rpc(fn, params) {
      calls.push({ fn, params });
      if (params.p_plan_id === "quota") {
        return { data: null, error: { code: "23514", message: "Maximum synthetic policy limit" } };
      }
      if (params.p_plan_id === "missing_rpc") {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
      }
      return {
        data: [
          {
            id: "pol-new-1",
            user_id: "u1",
            plan_id: params.p_plan_id,
            plan_name: "LIC's New Jeevan Anand",
            synthetic_policy_no: "DEMO-ANA-12345678",
            sum_assured: params.p_sum_assured,
            premium_amount: 68150,
            currency: "INR",
            payment_mode: params.p_payment_mode,
            next_due_date: "2026-12-17",
            premiums_paid: 0,
            total_premiums: 20,
            status: "Due soon",
            is_demo_data: true,
          },
        ],
        error: null,
      };
    },
  };

  // Client validation blocks out-of-range cover or invalid mode before RPC
  const bad = await createSyntheticDemoPolicy({
    planId: "anand",
    sumAssured: 500,
    paymentMode: "Weekly",
    session: { access_token: "t", user: { id: "u1" } },
    supabaseClient: mockSb,
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.errorCode, POLICY_ADD_ERROR_CODES.INVALID_INPUT);
  assert.equal(calls.length, 0);

  // Zero-rate plans still estimate positive synthetic demo premium (>= 100)
  assert.ok(estimateDemoPremium({ demoRate: 0, sumAssured: 500000 }) >= 100);

  // Valid RPC call
  const good = await createSyntheticDemoPolicy({
    planId: "anand",
    sumAssured: 1000000,
    paymentMode: "Yearly",
    entryAge: 30,
    session: { access_token: "t", user: { id: "u1" } },
    supabaseClient: mockSb,
  });
  assert.equal(good.ok, true);
  assert.equal(calls[0].fn, "create_synthetic_demo_policy");
  assert.equal("p_user_id" in calls[0].params, false);
  assert.equal("p_premium_amount" in calls[0].params, false);

  const quotaErr = await createSyntheticDemoPolicy({
    planId: "quota",
    sumAssured: 1000000,
    session: { access_token: "t", user: { id: "u1" } },
    supabaseClient: mockSb,
  });
  assert.equal(quotaErr.errorCode, POLICY_ADD_ERROR_CODES.LIMIT_REACHED);

  const rpcPending = await createSyntheticDemoPolicy({
    planId: "missing_rpc",
    sumAssured: 1000000,
    session: { access_token: "t", user: { id: "u1" } },
    supabaseClient: mockSb,
  });
  assert.equal(rpcPending.errorCode, POLICY_ADD_ERROR_CODES.RPC_NOT_DEPLOYED);
});

test("6. EN/HI translation parity & Migration 0006 RLS security verification", () => {
  const root = process.cwd();
  const translations = fs.readFileSync(path.join(root, "src/i18n/translations.js"), "utf8");

  for (const key of [
    "notif_reminders_on_note",
    "notif_section_due",
    "statement_title",
    "statement_watermark",
    "statement_share_cta",
    "mitra_clear_label",
    "mitra_clear_title",
    "reminders_scheduled_toast",
    "reminders_perm_denied",
    "reminders_expo_go_note",
    "add_pol_title",
    "add_pol_synthetic_notice",
    "add_pol_submit_cta",
    "add_pol_err_rpc_pending",
  ]) {
    const matches = translations.match(new RegExp(`\\b${key}:`, "g")) || [];
    assert.equal(matches.length, 2, `Translation key ${key} must exist in both en and hi`);
  }

  const mig6 = fs.readFileSync(
    path.join(root, "supabase/migrations/202612040006_add_synthetic_demo_policy_rpc.sql"),
    "utf8"
  );
  assert.ok(/SECURITY DEFINER/i.test(mig6));
  assert.ok(/SET search_path = ''/i.test(mig6));
  assert.ok(/auth\.uid\(\)/i.test(mig6));
  assert.ok(/REVOKE ALL ON FUNCTION public\.create_synthetic_demo_policy/i.test(mig6));
  assert.ok(/FROM PUBLIC, anon/i.test(mig6));
  assert.ok(/TO authenticated/i.test(mig6));
  assert.equal(/GRANT\s+INSERT\s+ON\s+public\.policies\s+TO\s+authenticated/i.test(mig6), false);
});

test("7. QA regressions: close/localized keys exist in both EN & HI, Hindi statement formatting works, and app.json splash is configured", () => {
  const root = process.cwd();
  const appJson = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
  assert.ok(appJson.expo?.splash?.image, "app.json splash.image must be configured");
  assert.equal(appJson.expo?.splash?.backgroundColor, "#1b2150");

  const translationsText = fs.readFileSync(path.join(root, "src/i18n/translations.js"), "utf8");
  for (const key of [
    "close",
    "all_policies_paid_desc",
    "pay_conflict_reset_cta",
    "mitra_prompt_explain_policy",
    "nominee_err_name",
    "clear_search",
  ]) {
    const matches = translationsText.match(new RegExp(`\\b${key}:`, "g")) || [];
    assert.equal(matches.length, 2, `Missing en/hi parity for key ${key}`);
  }

  const hiShare = formatPolicyStatementShareText(
    buildPolicyStatement({
      profile: { full_name: "Asha Demo", demo_customer_code: "DEMO-1234" },
      policies: [],
      payments: [],
      generatedAt: new Date("2026-12-08T10:00:00Z"),
    }),
    "hi"
  );
  assert.ok(hiShare.includes("धारा 80C"), "Hindi share statement must include localized non-tax notice");
});
