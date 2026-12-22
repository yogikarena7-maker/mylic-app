# MyLIC — Mission 5.3 Implementation, Pre-Migration Security & Test Report

**Date:** 2026-12-03  
**Remote Mutation Status:** **NONE APPLIED** (Migration `0006` prepared locally only — awaiting explicit user approval before applying remotely)

---

## 1. Mission Breakdown Summary (5.3A – 5.3E)

| Sub-Task | Scope | Status | Files Created / Modified |
| :--- | :--- | :--- | :--- |
| **5.3A** | **Home Notifications & Policy Statement** | **Implemented (Local + Bundled)** | `src/utils/notificationFeed.js`, `src/components/home/NotificationsSheet.js`, `src/utils/policyStatement.js`, `src/components/policies/PolicyStatementSheet.js`, `HomeScreen.js`, `PoliciesScreen.js`, `MainAppShell.js`, `translations.js` |
| **5.3B** | **Mitra Chat Per-User Persistence** | **Implemented (Zero DB Schema Change)** | `src/utils/mitraChatStore.js` (`AsyncStorage` scoped by `userId`), `MainAppShell.js` (hydrate/save/clear), `MitraScreen.js` (Clear Chat dialog), `translations.js` |
| **5.3C** | **Local Due-Date Reminders** | **Implemented (`expo-notifications ~58.1.11`)** | `package.json`, `app.json` (`expo-notifications` plugin), `src/utils/reminderPlan.js`, `src/services/reminderService.js`, `ProfileScreen.js`, `MainAppShell.js`, `translations.js` |
| **5.3D** | **Add Synthetic Demo Policy (`FR-017`)** | **Prepared Locally (Migration `0006` Pending Approval)** | `supabase/migrations/202612040006_add_synthetic_demo_policy_rpc.sql`, `supabase/tests/milestone5_3_policy_rpc_checks.sql`, `src/services/policyService.js`, `src/components/policies/AddDemoPolicySheet.js`, `PoliciesScreen.js`, `MainAppShell.js`, `translations.js` |
| **5.3E** | **Automated Tests & Bundle Verification** | **PASS (Local)** | `scripts/test-mission5-3-features.mjs` + regressions + Babel + Android Metro export (`3487` modules) |

---

## 2. Proposed Migration `0006` — Privilege Analysis & SQL Security Review

**File:** `supabase/migrations/202612040006_add_synthetic_demo_policy_rpc.sql`  
**Security Tests:** `supabase/tests/milestone5_3_policy_rpc_checks.sql` (inside `BEGIN; ... ROLLBACK;`)

### Privilege & RLS Analysis
1. **`public.policies` Table Privileges Preserved:**
   - Migrations `0001`–`0005` grant ONLY `SELECT` on `public.policies` to `authenticated` (with RLS `auth.uid() = user_id`), blocking direct `INSERT`, `UPDATE`, and `DELETE`.
   - Proposed Migration `0006` grants **ZERO** additional table privileges on `public.policies` to `anon` or `authenticated`.
2. **Function Privileges (`create_synthetic_demo_policy`):**
   - Defined as `SECURITY DEFINER` with `SET search_path = ''` (preventing search-path hijacking) and fully qualified `public.*` table references.
   - `REVOKE ALL ON FUNCTION public.create_synthetic_demo_policy(text, numeric, text, integer) FROM PUBLIC, anon;`
   - `GRANT EXECUTE ON FUNCTION public.create_synthetic_demo_policy(text, numeric, text, integer) TO authenticated;`
3. **Runtime Guardrails Inside `create_synthetic_demo_policy`:**
   - Derives owner identity strictly from `auth.uid()` (`42501` if `NULL`); never accepts a client `p_user_id`.
   - Locks `public.profiles` row (`FOR UPDATE`) to serialize concurrent policy additions per user (`23503` if profile missing).
   - Enforces a per-user quota of **maximum `10` policies** (`23514` if exceeded).
   - Validates `p_plan_id` against `public.plans`, `p_sum_assured` in `[100000, 20000000]` INR, `p_payment_mode` in `('Yearly', 'Half-Yearly', 'Quarterly', 'Monthly')`, and `p_entry_age` in `[18, 55]`.
   - Computes authoritative `premium_amount` (`>= 100`, using plan `demo_rate` with safe `48` fallback for `demo_rate = 0` plans like `shanti`/`index`), forces `currency = 'INR'`, `premiums_paid = 0`, `status = 'Due soon'`, `next_due_date = CURRENT_DATE + INTERVAL '14 days'`, `is_demo_data = true`, and a unique `DEMO-*` `synthetic_policy_no`.

---

## 3. Observed Automated Test & Build Results

| Suite / Check | Result | Observed Details |
| :--- | :--- | :--- |
| `node scripts/test-mission5-3-features.mjs` | **PASS (6 / 6)** | Notification feed ranking/exclusion, Policy Statement math & non-tax share text, Mitra `AsyncStorage` restart/isolation/sanitization, Local Reminder planning/privacy/permissions, `createSyntheticDemoPolicy` client validation/RPC contract, EN/HI key parity & Migration `0006` static SQL security checks |
| `node scripts/test-pay-edge-function.mjs` | **PASS (6 / 6)** | Mission 5.2 Edge Function regression |
| `node scripts/test-mobile-pay-integration.mjs` | **PASS (10 / 10)** | Mission 5.2 mobile payment, restart persistence, & server reconciliation regression |
| `node scripts/test-mitra-edge-function.mjs` | **PASS (9 / 9)** | Milestone 4 Mitra Edge Function regression |
| `node scripts/test-mobile-mitra-integration.mjs` | **PASS (5 / 5)** | Milestone 4 Mitra mobile & Markdown regression |
| `node scripts/test-milestone4-4-verification.mjs` | **PASS (7 / 7)** | Milestone 4.4 RAG & prompt-injection security regression |
| `node scripts/test-rag-ingestion.mjs` | **PASS (11 / 11)** | Milestone 4.2 corpus & embedding integrity regression |
| Babel JSX/JS parse (`babel-preset-expo`) | **PASS (15 / 15)** | Clean syntax across all new/modified `src/` JS/JSX files |
| Android Metro Export (`npx.cmd expo export --platform android`) | **PASS (`3487` modules)** | Compiled `.hbc` (`6.6MB`) with `expo-notifications ~58.1.11` cleanly (`exit 0`) |
| Secret & Protected-File Diff | **PASS** | `DESIGN.html`, Migrations `0001`–`0005`, `supabase/functions/` untouched; zero secrets in `src/` |

---

## 4. Pending Remote / Device Verification

1. **Migration `0006` Remote Application & SQL Test (`NOT APPLIED YET`):**
   - Requires explicit user approval before running `supabase db push --remote --yes` and executing `supabase/tests/milestone5_3_policy_rpc_checks.sql` against remote Postgres (`ROLLBACK`-only).
2. **Android Device / Development Build / APK Verification (`NOT RUN YET`):**
   - Interactive UI verification for `NotificationsSheet`, `PolicyStatementSheet`, Mitra chat persistence across cold restart, `AddDemoPolicySheet` (once Migration `0006` is applied), and local notification scheduling via `expo-notifications` on an Android dev build / EAS `.apk` (noting Expo Go SDK 58 may restrict full OS notification scheduling while handling gracefully without crashing).
