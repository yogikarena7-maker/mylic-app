# MyLIC — Multi-Level Test Execution Report

**Project:** MyLIC (Independent Academic Prototype · BCA Semester 6 · Synthetic Data Only)  
**Target Supabase Project:** `ytkagcuobuatypecrxuh` (production)  
**Verification Date:** 2026-12-08

---

## 1. Level-by-Level Test Matrix

| Level | Scope | Command / Method | Result | Exact Count / Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Level 1 — Static & Bundle Analysis** | Deno strict TS check (`mitra`, `pay`), Babel parse (`App.js` + `src/**`), EN/HI key parity + `t()` usage, Android Metro `.hbc` export, `admin-web` Vite build, secret & mutation scan | `deno check`, `@babel/core`, Node i18n parity check, `expo export --platform android`, `npm.cmd run build --prefix admin-web`, `test-mission5-4-admin.mjs #3` | **PASS** | Deno: `0` errors; Babel: `60/60` files parsed; i18n: `333` EN == `333` HI (`300` `t()` calls, `0` missing); Android bundle: `3487` modules (`.hbc` 6.6MB, exit `0`); `admin-web`: `1777` modules built (`18.61s`); Secret scan: `0` leaks. |
| **Level 1 — Config Hygiene** | Expo SDK & config check | `npx.cmd --yes expo-doctor` *(run pre-splash edit)* + `expo config --type public` | **19/20 PASS** | `expo` patch `58.1.0` vs `~58.1.1` advisory only (non-blocking); `"splash"` verified via JSON check in `test-mission5-3-features.mjs #7`. |
| **Level 2 & 3 — Mobile & Backend Automated Suites** | Mission 5.3 features (`notificationFeed`, `policyStatement`, `mitraChatStore`, `reminderPlan`, `policyService`, i18n/splash), `pay` Edge Function, mobile `pay` + offline idempotency, `mitra` Edge Function, mobile `mitra` + Markdown, M4.4 RAG/prompt-injection security, RAG corpus ingestion, `admin-web` RBAC/UI checks | 8 `node --test scripts/*.mjs` suites | **PASS (60 / 60)** | `test-mission5-3-features`: **7/7**<br>`test-pay-edge-function`: **6/6**<br>`test-mobile-pay-integration`: **10/10**<br>`test-mitra-edge-function`: **9/9**<br>`test-mobile-mitra-integration`: **5/5**<br>`test-milestone4-4-verification`: **7/7**<br>`test-rag-ingestion`: **11/11**<br>`test-mission5-4-admin`: **5/5**<br>(`0` failed, `0` skipped) |
| **Level 4 — Remote PostgreSQL Security Suites** | Zero client RAG privileges (`0005`), synthetic policy RPC limits/isolation (`0006`), admin RBAC / non-escalation / append-only audit (`0007`) | `npx.cmd --yes supabase db query --remote --yes --file ...` inside `BEGIN; ... ROLLBACK;` | **PASS (3 / 3)** | `milestone4_rag_security_checks.sql`: exit `0`<br>`milestone5_3_policy_rpc_checks.sql`: exit `0`<br>`milestone5_4_admin_rbac_checks.sql`: exit `0` |
| **Level 4 — Remote Schema, Functions & Counts** | Migration sync, active Edge Functions, DB entity counts | `supabase migration list --remote`, `supabase functions list`, `--read-only` SQL count query | **PASS** | Migrations `202612010001`–`202612040007` synced; `mitra` v7 (`ACTIVE`, `verify_jwt: true`), `pay` v1 (`ACTIVE`, `verify_jwt: true`); `plans=8`, `active_rag_docs=10`, `rag_chunks=19`, `active_admins=1`, `audit_logs=0`. |
| **Level 5 & 7 — Live Authenticated Customer `pay` E2E** | Live user session against deployed `pay` Edge Function & DB | `scripts/verify-live-pay.mjs` | **NOT EXECUTED** | Requires dedicated confirmed test credentials (`MYLIC_TEST_EMAIL`, `MYLIC_TEST_PASSWORD`; synthetic domain signups rejected by Supabase email validation & unconfirmed signup blocked without email link). |
| **Level 5 — Live Milestone 2 Two-User RLS Script** | Two-user live SDK checks | `scripts/test-milestone2-rls.mjs` | **NOT RE-RUN** | Documented previously (`milestone-2-final-report.md`); DB isolation re-verified via remote SQL suite above. |
| **Level 5 — Admin Web Live Browser Journey** | 12-step admin browser login, customer rejection, mutations, refresh, deactivation | Chrome DevTools MCP on `http://localhost:4173` | **BLOCKED** | Chrome remote debugging (`DevToolsActivePort` ENOENT) was unavailable in this host environment, and no admin password was provided/requested in chat. (`audit_log_count = 0` confirms manual browser mutations have not yet run.) |
| **Level 7 — Android Device / Emulator Execution** | Standalone APK installation, launch, UI dump, live Auth check | `Medium_Phone_API_37.0` (`adb` + `emulator`) on Dec 4 EAS APK `f902553d` | **PARTIAL PASS (Smoke Only)** | APK installed (`INSTALL_EXIT=0`), Welcome & Login launched cleanly, live invalid-login error rendered (`"Invalid email or password..."`), `0` crashes. Authenticated tabs (`Home`, `Plans`, `Mitra`, `Policies`, `Pay`, `Reminders`, `Statement`, `Profile`) & post-QA fixes **NOT TESTED** interactively. |

---

## 2. Protected Boundaries Verification

- `git diff --name-only -- DESIGN.html supabase/migrations/`: **Empty (0 changes)**.
- `supabase/functions/mitra/handler.ts`: Local regex + comment updated and verified via `deno check` & `test-mitra-edge-function.mjs` (`9/9`); remote `mitra` v7 left untouched pending deploy approval.
- Client secrets scan (`admin-web/src`, `admin-web/.env.example`, `admin-web/dist`, `src/`): **0 matches** for `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, `sb_secret_`, or `AIza...`.
