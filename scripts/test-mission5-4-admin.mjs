#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  ACCESS_DENIED_MESSAGE,
  verifyAdminSessionWithClient,
} from "../admin-web/src/lib/adminAuthHelpers.js";

test("1. verifyAdminSessionWithClient enforces server get_admin_session_status and signs out non-admins", async () => {
  // Active admin succeeds
  let signOutCount = 0;
  const adminClient = {
    auth: { async signOut() { signOutCount += 1; } },
    async rpc(fn) {
      assert.equal(fn, "get_admin_session_status");
      return { data: [{ user_id: "admin-1", is_admin: true, role: "admin" }], error: null };
    },
  };
  const okRes = await verifyAdminSessionWithClient(adminClient, { user: { id: "admin-1" } });
  assert.equal(okRes.authorized, true);
  assert.equal(okRes.role, "admin");
  assert.equal(signOutCount, 0);

  // Ordinary customer (is_admin: false) triggers signOut + Access Denied
  const custClient = {
    auth: { async signOut() { signOutCount += 1; } },
    async rpc() {
      return { data: [{ user_id: "cust-1", is_admin: false, role: null }], error: null };
    },
  };
  const deniedRes = await verifyAdminSessionWithClient(custClient, { user: { id: "cust-1" } });
  assert.equal(deniedRes.authorized, false);
  assert.equal(deniedRes.error, ACCESS_DENIED_MESSAGE);
  assert.equal(signOutCount, 1);

  // Spoofed/mismatched user_id or RPC error fails closed and signs out
  const errClient = {
    auth: { async signOut() { signOutCount += 1; } },
    async rpc() {
      return { data: null, error: { message: "RPC failure" } };
    },
  };
  const errRes = await verifyAdminSessionWithClient(errClient, { user: { id: "cust-1" } });
  assert.equal(errRes.authorized, false);
  assert.equal(errRes.error, ACCESS_DENIED_MESSAGE);
  assert.equal(signOutCount, 2);
});

test("2. Migration 0007 enforces RBAC, search_path, append-only audit logs, and preserves Milestone 4 RAG isolation", () => {
  const root = process.cwd();
  const mig7 = fs.readFileSync(
    path.join(root, "supabase/migrations/202612040007_mission_5_4_admin_rbac.sql"),
    "utf8"
  );
  const test7 = fs.readFileSync(
    path.join(root, "supabase/tests/milestone5_4_admin_rbac_checks.sql"),
    "utf8"
  );

  // Required objects
  for (const snippet of [
    "CREATE TABLE IF NOT EXISTS public.admin_users",
    "REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated",
    "CREATE OR REPLACE FUNCTION public.is_active_admin()",
    "SECURITY DEFINER",
    "SET search_path = ''",
    "CREATE OR REPLACE FUNCTION public.get_admin_session_status()",
    "CREATE TABLE IF NOT EXISTS public.admin_audit_logs",
    "CREATE OR REPLACE FUNCTION public.admin_get_overview_metrics()",
    "CREATE OR REPLACE FUNCTION public.admin_list_rag_documents()",
    "CREATE OR REPLACE FUNCTION public.admin_update_plan_metadata(",
    "CREATE OR REPLACE FUNCTION public.admin_toggle_rag_document_active(",
    "USING ERRCODE = '42501'",
  ]) {
    assert.ok(mig7.includes(snippet), `Migration 0007 missing required security construct: ${snippet}`);
  }

  // Ensure RAG tables receive ZERO authenticated table grants/policies
  assert.equal(
    /GRANT\s+SELECT\s+ON\s+public\.rag_(?:documents|chunks)\s+TO\s+authenticated/i.test(mig7),
    false,
    "RAG tables must not receive authenticated table SELECT grants"
  );
  assert.equal(
    /GRANT\s+(?:INSERT|UPDATE|DELETE)\s+ON\s+public\.admin_audit_logs\s+TO\s+authenticated/i.test(mig7),
    false,
    "admin_audit_logs must remain append-only (no authenticated INSERT/UPDATE/DELETE)"
  );

  assert.ok(test7.includes("BEGIN;") && test7.includes("ROLLBACK;"));
});

test("3. admin-web source, .env.example, and dist bundle contain zero server secrets or payment/admin mutations", () => {
  const root = process.cwd();
  const envExample = fs.readFileSync(path.join(root, "admin-web/.env.example"), "utf8");
  assert.ok(envExample.includes("VITE_SUPABASE_URL="));
  assert.ok(envExample.includes("VITE_SUPABASE_ANON_KEY="));
  assert.equal(/SERVICE_ROLE|GEMINI|RAZORPAY/i.test(envExample), false);

  const scanDirs = [path.join(root, "admin-web/src"), path.join(root, "admin-web/dist")];
  for (const dir of scanDirs) {
    if (!fs.existsSync(dir)) continue;
    const walk = (d) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(js|jsx|css|html)$/i.test(entry.name)) {
          const text = fs.readFileSync(full, "utf8");
          const isSource = full.includes(`${path.sep}src${path.sep}`);
          assert.equal(
            /sb_secret_[0-9A-Za-z_-]{8,}|AIza[0-9A-Za-z_-]{10,}|rzp_live_[0-9A-Za-z]{6,}|eyJ[0-9A-Za-z_-]{12,}\.[0-9A-Za-z_-]{12,}/.test(
              text
            ),
            false,
            `Embedded secret found in ${full}`
          );
          if (isSource) {
            assert.equal(
              /SUPABASE_SERVICE_ROLE_KEY|GEMINI_API_KEY|RAZORPAY_KEY_SECRET/i.test(text),
              false,
              `Forbidden server env name found in ${full}`
            );
            assert.equal(
              /\.from\(\s*["'](?:payments|policies|profiles|admin_users|plans|rag_documents|rag_chunks|admin_audit_logs)["']\s*\)\s*\.\s*(?:insert|update|delete|upsert)\b/.test(
                text
              ),
              false,
              `Forbidden direct write found in ${full}`
            );
          }
        }
      }
    };
    walk(dir);
  }
});

test("4. Task 5.4D routes, sidebar links, and approved RPC-only writes are properly wired", () => {
  const root = process.cwd();
  const appJsx = fs.readFileSync(path.join(root, "admin-web/src/App.jsx"), "utf8");
  const sidebarJsx = fs.readFileSync(
    path.join(root, "admin-web/src/components/AdminSidebar.jsx"),
    "utf8"
  );
  const plansJsx = fs.readFileSync(path.join(root, "admin-web/src/pages/PlansPage.jsx"), "utf8");
  const ragJsx = fs.readFileSync(
    path.join(root, "admin-web/src/pages/RagKnowledgePage.jsx"),
    "utf8"
  );
  const auditJsx = fs.readFileSync(
    path.join(root, "admin-web/src/pages/AuditLogsPage.jsx"),
    "utf8"
  );

  for (const route of ["/overview", "/customers-policies", "/payments", "/plans", "/rag-knowledge", "/audit-logs"]) {
    assert.ok(appJsx.includes(`path="${route}"`), `Missing route ${route} in App.jsx`);
    assert.ok(sidebarJsx.includes(`to: "${route}"`), `Missing nav item ${route} in AdminSidebar.jsx`);
  }

  assert.ok(plansJsx.includes('supabase.rpc("admin_update_plan_metadata"'));
  assert.ok(ragJsx.includes('supabase.rpc("admin_list_rag_documents")'));
  assert.ok(ragJsx.includes('"admin_toggle_rag_document_active"'));
  assert.ok(auditJsx.includes('.from("admin_audit_logs")'));
});

test("5. QA fixes: RagKnowledgePage preserves table on toggle error, PlansPage validates form, DataTable & dialogs meet a11y contracts", () => {
  const root = process.cwd();
  const ragJsx = fs.readFileSync(
    path.join(root, "admin-web/src/pages/RagKnowledgePage.jsx"),
    "utf8"
  );
  const plansJsx = fs.readFileSync(path.join(root, "admin-web/src/pages/PlansPage.jsx"), "utf8");
  const payJsx = fs.readFileSync(path.join(root, "admin-web/src/pages/PaymentsPage.jsx"), "utf8");
  const auditJsx = fs.readFileSync(
    path.join(root, "admin-web/src/pages/AuditLogsPage.jsx"),
    "utf8"
  );
  const tableJsx = fs.readFileSync(
    path.join(root, "admin-web/src/components/DataTable.jsx"),
    "utf8"
  );
  const sidebarJsx = fs.readFileSync(
    path.join(root, "admin-web/src/components/AdminSidebar.jsx"),
    "utf8"
  );
  const loginJsx = fs.readFileSync(path.join(root, "admin-web/src/pages/LoginPage.jsx"), "utf8");

  // RagKnowledgePage isolates mutation error from page load error
  assert.ok(ragJsx.includes("setToggleError("));
  assert.ok(ragJsx.includes('role="dialog"'));

  // PlansPage validates form submit cleanly and preserves dialog semantics
  assert.ok(plansJsx.includes("onSubmit={handleReviewSubmit}"));
  assert.ok(plansJsx.includes("max-h-[90vh] overflow-y-auto"));
  assert.ok(plansJsx.includes('role="dialog"'));

  // PaymentsPage surfaces policy lookup warning banner and limits rows
  assert.ok(payJsx.includes("setPoliciesWarning("));
  assert.ok(payJsx.includes(".limit(1000)"));

  // AuditLogsPage searches details JSON and distinguishes empty search vs zero rows
  assert.ok(auditJsx.includes("JSON.stringify(row.details"));
  assert.ok(auditJsx.includes("No matching audit log entries"));

  // DataTable uses scope="col" and LoginPage retains missing-config banner
  assert.ok(tableJsx.includes('scope="col"'));
  assert.ok(sidebarJsx.includes("sticky top-0 h-screen"));
  assert.ok(loginJsx.includes("if (isConfigured) clearAuthError()"));
});
