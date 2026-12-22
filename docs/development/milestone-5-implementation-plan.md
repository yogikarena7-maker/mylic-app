# MyLIC — Milestone 5 Implementation Plan & Project Audit

**Document Status:** Planning Only (Awaiting User Approval for Mission 5.2)  
**Baseline:** Milestones 1–4 Complete (`mitra` v4 deployed on `gemini-3.5-flash-lite`, Migration `0005` applied, `10` RAG documents / `19` chunks ingested, Expo SDK 58 mobile app verified on Android).  
**Preservation Rule:** Do NOT modify `DESIGN.html`, completed Milestones 1–4 functionality, existing JavaScript Expo architecture, or customer RLS policies (`auth.uid() = user_id`). Keep academic prototype scope (`com.mylic.academic`) and synthetic-data-only boundaries.

---

## 1. Executive Audit Summary

| Area | Status | Evidence / Findings |
| :--- | :--- | :--- |
| **Milestones 1–4 Core App & AI** | **PASS** | Expo React Native JS app (`App.js`, `MainAppShell.js`, 5 tabs: Home, Plans, Mitra, Policies, Profile), EN/HI `translations.js`, Supabase Migrations `0001`–`0005`, `mitra` Edge Function (`gemini-3.5-flash-lite` + `gemini-embedding-001` + `match_knowledge_chunks`), Markdown `ChatBubble.js`. |
| **Web Admin Panel** | **NOT IMPLEMENTED** | Zero web/admin code exists in the repo (no `admin/`, `web/`, `dashboard/`, Next.js/Vite app). `docs/phase-1/02-requirements-and-scope.md` (Section 5) and `05-technical-architecture.md` explicitly excluded admin/agent roles and web dashboards from the 30-day prototype (`RISK-11`). No `admin` role, JWT claim, or admin RLS exists in `0001`–`0005`. |
| **Server-Verified Payments (`pay` Edge Function & UI)** | **INCOMPLETE** | `record_verified_demo_payment(...)` `SECURITY DEFINER` RPC exists in `202612010003_auth_and_payment_functions.sql`, and `PoliciesScreen.js` / `PolicyDetailSheet.js` / `SampleReceiptSheet.js` render payment history & receipts. However, `supabase/functions/pay/` does **not** exist yet, and `HomeScreen.js`, `PoliciesScreen.js`, and `MainAppShell.js` still show `"Payments milestone"` preview modals. |
| **Razorpay Test Mode (`FR-023`)** | **NOT IMPLEMENTED** | Optional Test Mode (`OD-04`) HMAC-SHA256 verification and client checkout flow are not implemented. |
| **Add Synthetic Demo Policy (`FR-017`)** | **NOT IMPLEMENTED** | `add_existing_policy` in `PoliciesScreen.js` is not wired to create a new synthetic policy row. |
| **Mitra Chat Persistence (`FR-022`)** | **INCOMPLETE** | `chat_messages` table exists in `0001_initial_schema.sql`, but `MainAppShell.js` stores `mitraMessages` only in React state (in-memory). |
| **Local Due-Date Reminders (`FR-025`)** | **NOT IMPLEMENTED** | `expo-notifications` is not in `package.json`; `reminders_enabled` in `profiles` is not wired to local notification scheduling. |
| **Home / Profile Preview Placeholders** | **INCOMPLETE** | Notifications Bell (`handleOpenNotifications`), Premium Calendar, Paid Certificate / Statement, and Auto-Pay in `HomeScreen.js` / `translations.js` currently display informational modals. |
| **EAS Android `.apk` Build (`OD-08`)** | **NOT IMPLEMENTED** | `eas.json` does not exist in the project root; `app.json` defines `android.package: "com.mylic.academic"`, and no `.apk` build has been generated yet. |
| **Plan Content & Math Audit (`OD-03`)** | **NOT VERIFIED** | Seeded plan illustrations (`0002_seed_plans.sql`) and `PremiumCalculator` formulas have not been formally cross-checked against official LIC brochures. |
| **Live Payment E2E & APK Smoke Test** | **NOT VERIFIED** | Blocked pending Mission 5.2 (`pay` Edge Function) and Mission 5.5 (`eas.json` APK build). |

---

## 2. Web Admin Panel Audit Details

1. **Existence:** No Web Admin Panel exists anywhere in `c:\PROJECTS\LIC APP`.
2. **Implemented Pages/Features:** None.
3. **Auth & Authorization Separation:** Not implemented. All existing RLS policies in `0001_initial_schema.sql` and `0005_rag_knowledge_base.sql` enforce either customer-only access (`auth.uid() = user_id`), public read on `plans`, or `service_role`-only access on `knowledge_documents` / `knowledge_chunks`.
4. **Architectural Requirement if Added in Milestone 5:** Because Phase 1 explicitly scoped out an admin dashboard, adding one in Milestone 5 requires:
   - A **separate web project** (e.g., `admin-web/` using React/Vite or Next.js) so the Expo mobile app (`App.js`, `src/`) and its dependencies remain untouched.
   - **Strict RBAC separation** via a new migration (`0006_admin_role_and_audit.sql` or `app_metadata.role = 'admin'` / dedicated `admin_users` allowlist checked in `SECURITY DEFINER` helpers or Edge Functions) — **never** weakening existing customer RLS policies.

---

## 3. Prioritized Milestone 5 Roadmap

### Mission 5.2 — Server-Verified Demo Payments & Checkout Flow (`FR-024`, `OD-04`) [Priority: P0]
- **Objective:** Replace all `"Payments milestone"` preview modals with real server-verified simulated payments backed by a new `pay` Edge Function and `record_verified_demo_payment`, plus optional Razorpay Test Mode (`FR-023`) if credentials are configured.
- **Features & Files Involved:**
  - New: `supabase/functions/pay/index.ts`, `supabase/functions/pay/handler.ts`
  - New: `supabase/tests/pay.test.ts`
  - New/Updated Mobile: `src/services/payments.js` (or `src/services/policies.js`), `src/components/policies/PayConfirmSheet.js` (lightweight confirmation modal preserving `DESIGN.html` navy-gold styling), `src/screens/HomeScreen.js`, `src/screens/PoliciesScreen.js`, `src/navigation/MainAppShell.js`, `src/i18n/translations.js`
- **Dependencies:** Existing `record_verified_demo_payment` RPC in `202612010003_auth_and_payment_functions.sql`; Milestones 1–4 complete.
- **Implementation Steps:**
  1. Create `supabase/functions/pay/handler.ts` and `index.ts`: authenticate caller via `supabase.auth.getUser(jwt)`, validate `policy_id`, `mode` (`'demo_simulated'` or optional `'razorpay_test'`), and `idempotency_key` (`>= 8` chars), verify HMAC-SHA256 if `razorpay_test`, and invoke `record_verified_demo_payment` via `service_role` client.
  2. Deploy `pay` Edge Function to Supabase (`--no-verify-jwt` with internal `getUser` check matching `mitra` pattern, or standard JWT verification + explicit `getUser`).
  3. Add mobile service helper calling `supabase.functions.invoke("pay", { body: { policy_id, mode: "demo_simulated", idempotency_key } })` and refreshing policies/payments state afterward.
  4. Replace `openPayPreview` (`HomeScreen.js`), `handlePayPreview` (`PoliciesScreen.js`), and `onBuyDemo` (`MainAppShell.js`) with the payment confirmation flow and receipt view (`SampleReceiptSheet.js`).
  5. Update `translations.js` strings to remove `"Payments milestone"` placeholder notices.
- **Acceptance Criteria:**
  - Unauthenticated `POST /functions/v1/pay` returns HTTP `401`.
  - Authenticated demo payment inserts a row in `payments`, increments `policies.premiums_paid`, advances `policies.next_due_date`, and displays in `PolicyDetailSheet` + `SampleReceiptSheet`.
  - Duplicate `idempotency_key` returns `is_duplicate: true` without double-charging.
- **Testing Requirements:**
  - Deno unit/handler tests (`supabase/tests/pay.test.ts`) + `deno check`.
  - Live Supabase Edge Function HTTP `401` and authenticated `200` verification.
  - Android E2E test: pay due policy -> verify updated `premiums_paid`, `next_due_date`, and receipt.

---

### Mission 5.3 — Policy Actions, Chat Persistence & Local Reminders (`FR-017`, `FR-022`, `FR-025`) [Priority: P1]
- **Objective:** Complete remaining customer workflows (synthetic policy creation, Mitra chat history persistence, local due-date reminders, and Home quick-service modal polish).
- **Features & Files Involved:**
  - `src/screens/PoliciesScreen.js` + new `src/components/policies/AddDemoPolicySheet.js` (`FR-017`)
  - `src/navigation/MainAppShell.js` + `src/services/mitra.js` (read/write `chat_messages` table for `FR-022`)
  - `package.json`, `app.json`, `src/screens/ProfileScreen.js`, `src/services/notifications.js` (`expo-notifications` for `FR-025`)
  - `src/screens/HomeScreen.js` & `src/i18n/translations.js` (wire Notifications Bell to actual due policies list + Paid Certificate/Statement to real `payments` summary)
- **Dependencies:** Mission 5.2 completed (so Paid Certificate/Statement reflects real `payments`).
- **Implementation Steps:**
  1. Wire `add_existing_policy` to insert a synthetic `DEMO-*` policy (with `is_demo_data = true` and user-scoped RLS) using seeded `plans`.
  2. Persist and hydrate `mitraMessages` from `public.chat_messages` on login/tab load, keeping clear-chat option safe.
  3. Install `expo-notifications` via `npx expo install expo-notifications` and wire `ProfileScreen.js` `reminders_enabled` toggle to schedule/cancel local due-date reminders for policies due within 14 days.
  4. Replace static preview text in Home Notifications / Statement modals with live policy due-date and payment-summary data.
- **Acceptance Criteria:**
  - New synthetic demo policy persists across app reloads and obeys RLS.
  - Mitra conversation history restores on app restart for the same authenticated user.
  - Reminders toggle requests notification permission gracefully and schedules local reminders when enabled.
- **Testing Requirements:**
  - Mobile service tests + manual Android verification for add policy, restart persistence, and notification permission flow.

---

### Mission 5.4 — Web Admin Panel (Separate Workspace + Admin RBAC) [Priority: P1 — Confirm Scope]
- **Objective:** Build an isolated Web Admin Panel connected to the existing Supabase project for viewing synthetic demo portfolios, managing `plans` catalog metadata, inspecting `payments` audit logs, and reviewing `knowledge_documents` RAG inventory—strictly separated from customer access.
- **Features & Files Involved:**
  - New Migration: `supabase/migrations/202612040006_admin_rbac.sql` (adds `public.admin_users` or `is_admin()` helper checking JWT `app_metadata.role = 'admin'`, plus admin-only read/manage policies without altering customer RLS).
  - New Edge Function (if privileged cross-user ops needed): `supabase/functions/admin/index.ts`
  - New Web Workspace: `admin-web/` (Vite + React + Tailwind + `@supabase/supabase-js`, completely separate from root Expo `package.json`).
- **Dependencies:** User confirmation to include Web Admin Panel in Milestone 5 (since Phase 1 deferred it).
- **Implementation Steps:**
  1. Apply Migration `0006` creating strict admin-only authorization (`is_admin()`) verified against `auth.users` / `admin_users`, ensuring normal customer accounts receive `403` / zero rows on admin queries.
  2. Scaffold `admin-web/` with separate `.env.example`, login gate (rejecting non-admin Supabase sessions immediately), Overview KPIs, Plans manager, Demo Policies & Payments audit table, and RAG Knowledge Base status view (`10` docs / `19` chunks).
  3. Verify customer app regression suite remains 100% unaffected.
- **Acceptance Criteria:**
  - Customer test account cannot access any admin route or admin table/function (`403` / empty RLS result).
  - Admin account can sign in to `admin-web/` and inspect plans, synthetic policies, payments, and RAG documents.
- **Testing Requirements:**
  - RLS negative tests (customer JWT rejected on admin endpoints/tables).
  - Web build check (`npm run build` in `admin-web/`) + authenticated admin login E2E check.

---

### Mission 5.5 — Plan Accuracy Audit, EAS Android `.apk` Build & Final QA (`OD-03`, `OD-08`, Days 28–30) [Priority: P0 for Release]
- **Objective:** Verify plan illustration numbers, produce an installable Android `.apk` via EAS Build, run full end-to-end smoke tests on the `.apk`, and finalize academic/viva documentation.
- **Features & Files Involved:**
  - New: `eas.json` (preview APK profile: `android.buildType: "apk"`)
  - `app.json` (verify permissions/icons/package `com.mylic.academic`)
  - New Docs: `docs/development/milestone-5-final-report.md`, `docs/phase-1/viva-and-architecture-summary.md` (if needed)
- **Dependencies:** Missions 5.2 and 5.3 (and 5.4 if approved).
- **Implementation Steps:**
  1. Cross-check `0002_seed_plans.sql` and `PremiumCalculator.js` against official LIC plan terms (`OD-03`) and document any synthetic approximations.
  2. Configure `eas.json` and build Android `.apk` (`eas build -p android --profile preview`).
  3. Install `.apk` on Android device/emulator and run full smoke test (Auth -> Home -> Plans -> Mitra EN/HI -> Pay -> Policies -> Profile).
  4. Run final secret scan (`git grep` / env check) and publish `milestone-5-final-report.md`.
- **Acceptance Criteria:**
  - Installable Android `.apk` builds cleanly and passes all E2E smoke checks.
  - Zero committed secrets; all Milestones 1–5 documented with verified statuses.
- **Testing Requirements:**
  - Full Android `.apk` E2E checklist + secret scan + RLS verification.

---

## 4. Next Action
**STOPPING HERE FOR APPROVAL.** Review this audit and roadmap, confirm whether **Mission 5.4 (Web Admin Panel)** should be included, and approve **Mission 5.2** before any implementation begins.
