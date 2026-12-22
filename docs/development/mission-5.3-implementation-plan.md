# MyLIC — Mission 5.3 Complete Project Inspection & Implementation Plan

**Document Status:** Planning Only (No Source Code, Migrations, or Configuration Modified)  
**Baseline:** Milestones 1–4 Complete + Mission 5.2 Complete (`pay` v1 deployed and `ACTIVE` with `verify_jwt: true`)  
**Preservation Rule:** Preserve `DESIGN.html`, Expo JavaScript architecture, Milestones 1–4, Mission 5.2, existing RLS policies (`0001`–`0005`), EN/HI bilingual support, and academic synthetic-data boundaries.

---

## 1. Current Implementation Audit

### Database & Backend (`supabase/`)
- **Migrations `0001`–`0005` (`ytkagcuobuatypecrxuh` production, synced identically):**
  - `202612010001_initial_schema.sql`: Tables `plans`, `profiles`, `policies`, `nominees`, `payments`.
    - `plans`: `authenticated` `SELECT` only (`plans_select_authenticated`).
    - `profiles`: `authenticated` `SELECT` + `UPDATE (full_name, preferred_language, reminders_enabled)` scoped to `auth.uid() = id`.
    - `policies`: `authenticated` **`SELECT` only** (`policies_select_own`, `auth.uid() = user_id`); direct client `INSERT`/`UPDATE`/`DELETE` revoked.
    - `nominees`: `authenticated` CRUD (`auth.uid() = user_id`) with `trg_nominees_share_limit` (`<= 100%`).
    - `payments`: `authenticated` **`SELECT` only** (`payments_select_own`, `auth.uid() = user_id`); `ON DELETE RESTRICT`; writes allowed solely via `record_verified_demo_payment`.
  - `202612010002_seed_plans.sql`: Seeds 8 sample LIC plans (`demo_rate`, `perks`, `is_popular`, `verification_status`).
  - `202612010003_auth_and_payment_functions.sql`: `handle_new_user()` trigger (1 profile + 3 synthetic policies + 2 nominees) & `record_verified_demo_payment(...)` (`SECURITY DEFINER`, executable only by `service_role`).
  - `202612010004_grant_service_role_table_privileges.sql`: Explicit minimal `service_role` grants (`SELECT, DELETE` on `policies`/`profiles`; `SELECT` on `payments`, `plans`, `nominees`).
  - `202612010005_rag_knowledge_base.sql`: `rag_documents`, `rag_chunks`, and `match_knowledge_chunks`.
- **Verified Live `public` Tables (`pg_tables` inspection):**
  - `nominees`, `payments`, `plans`, `policies`, `profiles`, `rag_chunks`, `rag_documents` (**7 tables total**).
  - **CRITICAL AUDIT FINDING:** **No `chat_messages` or `ai_messages` table exists** in Migrations `0001`–`0005` or in live Postgres (`docs/development/mitra-edge-function.md` explicitly recorded: *"Chat history remains in mobile client memory only (no chat-history table)"*).
- **Deployed Edge Functions:**
  - `mitra` v4 (`ACTIVE`, `verify_jwt: true`, `gemini-3.5-flash-lite` + `gemini-embedding-001` + `match_knowledge_chunks`)
  - `pay` v1 (`ACTIVE`, `verify_jwt: true`, `simulated_demo` only via `record_verified_demo_payment`)

### Mobile Customer Application (`App.js`, `src/`)
- **Navigation & Persistence (`MainAppShell.js`, `src/lib/supabase.js`):**
  - Uses `@react-native-async-storage/async-storage` for Supabase auth sessions (`supabase.js`) and Mission 5.2 pending payment idempotency keys (`src/utils/pendingPaymentStore.js`).
  - Holds `mitraMessages` purely in React `useState` inside `MainAppShell.js` (initialized with localized welcome bubble).
- **Home (`src/screens/HomeScreen.js`):**
  - Header bell button (`handleOpenNotifications`) has a hardcoded gold indicator dot and opens a plain-text `DemoInfoModal` showing only `nextDuePolicy` + static badge note.
  - `Pay Demo` and `Pay Premium` (`svc_pay`) now launch live Mission 5.2 `PayConfirmSheet`.
  - `Paid Certificate` (`svc_cert`) and `Premium Calendar` (`svc_cal`) still open informational `DemoInfoModal` placeholders pointing to the Policies tab.
- **Policies (`src/screens/PoliciesScreen.js`, `PolicyDetailSheet.js`, `SampleReceiptSheet.js`):**
  - Renders policy list, progress bars, `PolicyDetailSheet`, `PayConfirmSheet`, and `SampleReceiptSheet` (single-payment receipt).
  - `Add existing policy` button (`add_existing_policy`) opens static `link_policy_title` `DemoInfoModal` (*"Academic Prototype Boundary"*).
- **Profile (`src/screens/ProfileScreen.js`, `src/context/AuthContext.js`):**
  - `handleToggleReminders` persists `profiles.reminders_enabled` (`In-app (Demo)` / `Off`) in Supabase via `updateProfilePreferences({ reminders_enabled })`, but does not interact with OS notifications (`expo-notifications` is not in `package.json`).

---

## 2. Feature-by-Feature Gap Analysis

| Feature | Current State | Target State | Key Technical Gap |
| :--- | :--- | :--- | :--- |
| **1. Add Existing Policy (`FR-017`)** | Static `DemoInfoModal` explaining live LIC lookup is out of scope. | Interactive **"Add Synthetic Demo Policy"** bottom sheet allowing selection from the 8 `plans`, cover amount, and payment mode (`Yearly`/`Half-Yearly`/`Quarterly`/`Monthly`), inserting a user-owned synthetic `DEMO-*` policy safely. | `public.policies` is **`SELECT`-only** for `authenticated` (`0001_initial_schema.sql`). Clients cannot directly `INSERT` into `policies` without bypassing RLS. Requires a **server-side path** (Edge Function or `SECURITY DEFINER` RPC). |
| **2. Mitra Chat Persistence (`FR-022`)** | `mitraMessages` stored in volatile React `useState` inside `MainAppShell.js`; lost on reload/sign-out. | Restores previous conversation messages cleanly for the signed-in user across app restarts, persists new user/AI turns, and offers safe "Clear Chat" without losing the welcome prompt. | **`chat_messages` table does not exist** in Migrations `0001`–`0005`. Choosing between zero-schema `AsyncStorage` persistence vs adding a `0006` `chat_messages` table must respect *"Avoid unnecessary database schema changes"* and *"Do not apply migrations"*. |
| **3. Local Due-Date Reminders (`FR-025`)** | Toggle saves `profiles.reminders_enabled` to DB (`true`/`false`), no actual device reminders scheduled. | Enabling reminders requests OS notification permission cleanly (with fallback message if denied) and schedules local due-date reminders (e.g., 7 days before & 1 day before `next_due_date`, or immediate test/preview alert) for unpaid synthetic policies; disabling/sign-out/paying updates/cancels schedules. | `expo-notifications` is not installed (`package.json`); `app.json` lacks notification plugin config; Android 13+ permission handling and Expo Go SDK 58 behavior must be checked. |
| **4. Home Notifications** | Static gold dot on bell; `DemoInfoModal` displays only 1 line (`nextDuePolicy`) with no action buttons. | Functional **Notifications Center** bottom sheet listing actionable synthetic alerts: overdue/due-soon premiums (`<= 30` days), recent recorded `SIM-DEMO-*` payments, reminder preference status, and direct actions (`Pay Now`, `View Receipt`, `View Policy`), plus accurate unread indicator dot (`alerts.length > 0`). | Currently hardcodes dot visibility and passes flat string into `DemoInfoModal`. Requires pure notification-feed builder + dedicated sheet component matching `DESIGN.html`. |
| **5. Policy Statement** | `Paid Certificate` (`svc_cert`) opens info modal mentioning `Policies` tab; `SampleReceiptSheet` shows 1 single payment. | Functional **Synthetic Policy & Premium Statement** sheet accessible from Home `Paid Certificate` (`svc_cert`) and Policies tab, summarizing total sum assured, all synthetic policies, installment progress, next due dates, YTD/total recorded `payments` ledger (`SIM-DEMO-*`), explicit non-tax academic watermark, and printable/shareable text summary. | No consolidated statement builder or multi-policy + ledger view exists; needs clear separation from real LIC tax certificates (`Section 80C` disclaimer). |

---

## 3. Recommended Implementation Architecture

### Decision Framework Around Constraints
Because the project preserves `0001`–`0005` without unnecessary migrations and **must not** deploy/modify remote migrations unapproved, here is the cleanest two-tier architecture aligned with Milestones 1–4 and Mission 5.2:

1. **Features 3, 4, and 5 (Zero Backend/Schema Changes Required):**
   - **Home Notifications (`NotificationsSheet.js` + `src/utils/notificationFeed.js`):** Pure derivation from existing `policies`, `payments`, and `profile.reminders_enabled`. Bell badge dot shows only when actionable alerts exist (`dueSoonCount > 0 || recentPaymentsCount > 0`). Tapping an alert jumps directly to `PayConfirmSheet`, `SampleReceiptSheet`, or `Policies` tab.
   - **Policy Statement (`PolicyStatementSheet.js` + `src/utils/policyStatement.js`):** Read-only consolidated synthetic portfolio & payment ledger derived from `usePolicies` + `profile`. Accessible from `HomeScreen` (`svc_cert` — *"Paid Certificate / Statement"*) and `PoliciesScreen` header/summary action. Preserves `SampleReceiptSheet.js` unchanged for single-payment receipts. Supports formatted clipboard/Share text summary (`React Native Share.share(...)` — zero new native dependency!).
   - **Local Due-Date Reminders (`src/services/reminderService.js` + `expo-notifications`):** Installed via `npx expo install expo-notifications` with safe lazy wrapper so pure logic is Node-testable. Syncs scheduled local notifications deterministically whenever `profile.reminders_enabled`, `policies`, `language`, or `session` changes (including rescheduling after a Mission 5.2 payment shifts `next_due_date`!). Clears all scheduled MyLIC notifications cleanly on `Off` toggle or `SIGNED_OUT`.

2. **Feature 2 — Mitra Chat Persistence (`FR-022`):**
   - **Primary Recommended Path (Zero Schema Changes — Meets *"using existing structure / avoid unnecessary DB changes"* cleanly via existing client persistence pattern):**
     - Create `src/utils/mitraChatStore.js` using `@react-native-async-storage/async-storage` (the exact persistence engine used by `supabase.js` and `pendingPaymentStore.js`), scoped strictly per authenticated user key `mylic:mitra_chat:v1:${userId}` (`MAX_PERSISTED_MESSAGES = 60`).
     - Filters out volatile `typing` and transient network `isError` entries before persisting, preserves `sources`, `grounded`, and `isPreview` metadata, hydrates on sign-in / app launch inside `MainAppShell.js`, and provides a localized `"Clear Chat"` confirmation option in `MitraScreen` (preserving the welcome bubble).
   - **Alternative Cross-Device DB Path (Only if explicit Migration `0006` is approved later):** Add `public.chat_messages` table (`id`, `user_id`, `role`, `text`, `sources jsonb`, `grounded boolean`, `created_at`) with `auth.uid() = user_id` RLS, synced via `mitraChatStore` cache. *(Paused unless user approves a `0006` migration.)*

3. **Feature 1 — Add Existing Policy (`FR-017`):**
   - Because `public.policies` **must remain `SELECT`-only for `authenticated` clients** (`0001_initial_schema.sql`), there are only two secure ways to create a synthetic policy:
     - **Option 1A (Edge Function `supabase/functions/add-demo-policy/` with `verify_jwt = true` — Zero SQL Migration if `service_role` already holds table `INSERT` privilege):**
       - Authenticates caller via `userClient.auth.getUser(accessToken)`.
       - Validates `plan_id` against `public.plans`, validates `sum_assured` (within allowed bounds e.g. ₹1,00,000–₹2,00,00,000), `payment_mode` (`Yearly`, `Half-Yearly`, `Quarterly`, `Monthly`), optional synthetic label, and entry age (`18..55`).
       - Enforces maximum active synthetic policy quota per user (e.g. `<= 10` policies) to prevent spam.
       - Computes authoritative `premium_amount` on the server from `plan.demo_rate` (never trusting client `premium_amount`), generates unique `DEMO-<CODE>-<RAND>` `synthetic_policy_no`, sets `currency = 'INR'`, `premiums_paid = 0`, `status = 'Due soon'`, `next_due_date = CURRENT_DATE + 15 days`, `is_demo_data = true`, and inserts via `serviceClient`.
       - *(Requires verifying `service_role` `INSERT` grant on `public.policies` and user approval to deploy one new Edge Function.)*
     - **Option 1B (`SECURITY DEFINER` Postgres RPC `create_synthetic_demo_policy` via Migration `0006`):**
       - Same strict server-side computation + `auth.uid()` enforcement inside PostgreSQL, avoiding an extra Edge Function, but requires applying Migration `0006`.
   - **Mobile UI (`AddDemoPolicySheet.js`):** Clean bottom sheet triggered by `PoliciesScreen` `"Add existing policy"` button with explicit *"Adds a Synthetic Demo Policy — Not Linked to Live LIC Records"* notice, plan picker, sum assured / mode selector, live preview of estimated demo premium matching `PlanDetailSheet` formula, and `usePolicies.refresh()` on success.

---

## 4. Exact Files to Create or Modify

### New Files Proposed
1. `src/utils/notificationFeed.js` — Pure alert builder (overdue/due-soon policies, recent payments, reminder summary, unread count).
2. `src/components/home/NotificationsSheet.js` — Functional Notifications modal replacing the plain-text bell preview.
3. `src/utils/policyStatement.js` — Pure statement aggregator (cover totals, policy summary rows, `payments` ledger, shareable text formatter).
4. `src/components/policies/PolicyStatementSheet.js` — Functional Synthetic Policy Statement sheet with Share & academic non-tax disclaimer.
5. `src/services/reminderService.js` — Local notification permission check, scheduling, cancellation, and reconciliation via `expo-notifications` (with pure scheduling-plan helper `buildReminderSchedulePlan`).
6. `src/utils/mitraChatStore.js` — Per-user `AsyncStorage` chat persistence & sanitization helper (`createMitraChatStore`).
7. `src/components/policies/AddDemoPolicySheet.js` — Simulated demo policy creation bottom sheet (only if Option 1A/1B server endpoint/RPC is approved).
8. `src/services/policyService.js` — Client Edge Function/RPC caller for adding a synthetic demo policy cleanly (`createSyntheticDemoPolicy`).
9. `supabase/functions/add-demo-policy/handler.ts` & `index.ts` *(if Option 1A Edge Function path is chosen)* **OR** `supabase/migrations/202612040006_*.sql` *(if Option 1B/Option B DB migrations are approved)*.
10. Automated test suites:
    - `scripts/test-mission5-3-features.mjs` (unit + integration tests for notifications feed, statement builder, reminder scheduler plan, Mitra chat persistence across restart/user-switch, and synthetic policy payload/Edge handler if Option 1A).

### Existing Files to Modify (Minimal, Additive Edits)
1. `package.json` & `app.json` — Add `expo-notifications` (only for local reminders; confirm plugin config).
2. `src/screens/HomeScreen.js` — Render real alert dot condition (`alerts.length > 0`), wire bell icon to `NotificationsSheet`, and wire `Paid Certificate` (`svc_cert`) to `PolicyStatementSheet`.
3. `src/screens/PoliciesScreen.js` — Add `"Statement"` trigger (non-intrusive button matching header/card style) and wire `"Add existing policy"` button to `AddDemoPolicySheet`.
4. `src/screens/MitraScreen.js` — Add subtle `"Clear"` header icon button with confirmation dialog and ensure message array stays synchronized cleanly.
5. `src/screens/ProfileScreen.js` — Trigger local reminder permission & rescheduling feedback cleanly when `reminders_enabled` is toggled (`handleToggleReminders`).
6. `src/navigation/MainAppShell.js` — Hydrate/persist `mitraMessages` per `user.id`, run `reminderService` sync on `profile.reminders_enabled` / `policiesData.policies` / `language` changes, cancel reminders on `SIGNED_OUT` / `Off`, and host `NotificationsSheet` / `PolicyStatementSheet` cleanly without overlapping modals.
7. `src/i18n/translations.js` — Add bilingual EN + HI strings for notifications sheet, policy statement, local reminders permissions/errors, clear-chat confirmation, and add-demo-policy form.

---

## 5. Database / RLS Impact Assessment

- **Existing Tables (`0001`–`0005`):**
  - `plans`, `profiles`, `nominees`, `payments`, `rag_documents`, `rag_chunks`: **ZERO changes.**
  - `policies`: **Preserve** `REVOKE ALL` + `GRANT SELECT TO authenticated` + `policies_select_own` (`auth.uid() = user_id`). Clients **must NOT** be granted direct `INSERT`/`UPDATE`/`DELETE` on `policies`, because doing so would allow modifying `premium_amount`, `premiums_paid`, `next_due_date`, and `status`, undermining Mission 5.2 payment integrity!
- **Impact of Feature 1 (Add Existing Policy):**
  - Must use **server-side insertion** (`add-demo-policy` Edge Function via `service_role` with strict `getUser(jwt)` check, OR an approved `SECURITY DEFINER` RPC). Before implementing Option 1A, inspect `pg_class` / table privileges to confirm `service_role` has `INSERT` on `public.policies` (`202612010004` only explicitly added `SELECT, DELETE`).
- **Impact of Feature 2 (Mitra Chat Persistence):**
  - **Zero DB impact** if `AsyncStorage` per-user persistence (`src/utils/mitraChatStore.js`) is approved.
  - Only adds `public.chat_messages` if cross-device DB sync is explicitly prioritized and a `0006` migration is approved.

---

## 6. Security & Privacy Considerations

1. **No Client-Side Policy Tampering:** Adding a synthetic policy computes `premium_amount`, `next_due_date`, `premiums_paid = 0`, `currency = 'INR'`, `is_demo_data = true`, and `DEMO-*` identifier strictly on the server under verified `auth.uid()`. Per-user policy cap (e.g., `10` rows) prevents unbounded table growth.
2. **Per-User Local Storage Isolation & Wipe:** `mitraChatStore` namespaces storage keys by `user.id` (`mylic:mitra_chat:v1:<userId>`) and stores no JWTs, emails, customer codes, or payment credentials. Only rendered message fields (`id`, `from`, `text`, `sources`, `grounded`, `isPreview`) are persisted; URLs remain sanitized through existing `sanitizeSourceUrl` (`http:`/`https:` only).
3. **Notification Privacy (`NFR` / Android Lock Screen):** Local reminder notification titles and bodies use general text (*"Upcoming Demo Premium Due — LIC's New Jeevan Anand"*) without displaying customer names, synthetic policy numbers, emails, or PII on locked device screens.
4. **Notification Permission Hygiene:** Never spam permission prompts on app launch; request `expo-notifications` permission **only** when the user explicitly turns `reminders_enabled` **On** in `ProfileScreen`, and gracefully revert or inform the user if OS permission is denied.
5. **Academic Prototype Disclaimers:** Every new surface (`AddDemoPolicySheet`, `PolicyStatementSheet`, `NotificationsSheet`) preserves prominent prototype notices confirming synthetic data and zero official LIC tax/legal validity.

---

## 7. Phased Mission Breakdown (Execution Tasks)

| Sub-Task | Scope | Backend / Deps Needed |
| :--- | :--- | :--- |
| **Task 5.3A — Home Notifications & Policy Statement** | `notificationFeed.js`, `NotificationsSheet.js`, `policyStatement.js`, `PolicyStatementSheet.js`, `HomeScreen.js` & `PoliciesScreen.js` wiring, EN/HI keys | None (uses existing `policies` + `payments` RLS) |
| **Task 5.3B — Mitra Chat Persistence** | `mitraChatStore.js` (`AsyncStorage` per `userId`), `MainAppShell.js` hydration/save + `MitraScreen.js` Clear Chat action, EN/HI keys | None *(or Migration `0006` if DB option selected)* |
| **Task 5.3C — Local Due-Date Reminders** | Install `expo-notifications`, `reminderService.js`, `ProfileScreen.js` toggle permission & feedback, `MainAppShell.js` lifecycle sync, EN/HI keys | `expo-notifications` (`npx expo install`) |
| **Task 5.3D — Secure Add Synthetic Demo Policy** | `AddDemoPolicySheet.js`, `policyService.js`, `PoliciesScreen.js` wiring, EN/HI keys, plus `add-demo-policy` Edge Function (`verify_jwt: true`) or `0006` RPC | Edge Function deploy **OR** approved `0006` migration |
| **Task 5.3E — Automated & Android Verification** | `scripts/test-mission5-3-features.mjs`, regressions (Milestones 4 & 5.2), Babel/TS checks, `expo export --platform android`, report | Device E2E testing on Android |

---

## 8. Feature Acceptance Criteria

1. **Add Existing Policy:**
   - Selecting a sample plan, cover amount, and mode creates a new `DEMO-*` synthetic policy owned by the authenticated user with server-computed premium and `is_demo_data = true`.
   - Policy persists across app reloads, renders cleanly in `Policies` & `Home`, and works with Mission 5.2 simulated payment immediately.
   - Direct client `supabase.from("policies").insert(...)` remains blocked (`42501`), and client-tampered amounts/premiums_paid are rejected.
2. **Mitra Chat Persistence:**
   - Authenticated chat turns (EN & HI, plus RAG `sources` and `grounded` badges) survive force-closing and restarting the app.
   - Signing in as a different user isolates chat history completely; tapping Clear Chat resets safely to the welcome message.
3. **Local Due-Date Reminders:**
   - Turning `Premium reminders` **On** checks/requests OS permission and schedules local due-date reminders only for unpaid policies when `reminders_enabled = true`.
   - Turning reminders **Off**, signing out, or paying a due policy cancels/updates the corresponding scheduled reminders cleanly.
4. **Home Notifications:**
   - Notification bell indicator badge reflects actual actionable synthetic alerts (hidden when 0 alerts exist).
   - Opening Notifications displays live due/overdue policies and recent `SIM-DEMO-*` payment confirmations with working quick-action buttons (`Pay`, `View Receipt`, `View Policy`).
5. **Policy Statement:**
   - Shows consolidated synthetic cover totals, all active/paid-up policies, installment counts, next due dates, and full recorded `payments` ledger with clear non-tax academic disclaimer and EN/HI translations.

---

## 9. Testing Plan (Automated & Manual Android)

- **Automated Tests (`scripts/test-mission5-3-features.mjs`):**
  1. `notificationFeed.js`: zero policies, overdue/due-soon sorting, Paid-up excluded from due alerts, recent payments formatting.
  2. `policyStatement.js`: totals accuracy, multi-policy summary, ledger ordering, shareable text EN/HI formatting, non-tax disclaimer present.
  3. `mitraChatStore.js`: persistence across simulated restarts, per-user isolation, welcome message preservation, corrupt storage tolerance, `typing`/`isError` exclusion, message cap enforcement.
  4. `reminderService.js` (`buildReminderSchedulePlan`): skips Paid-up policies, clamps past trigger dates safely, produces deterministic identifiers so re-sync replaces cleanly without duplicate alerts, cancels all on `reminders_enabled = false`.
  5. `add-demo-policy` Edge Function handler tests (if Option 1A): `401` unauth, `400` invalid plan/cover/override rejection, quota cap enforcement, server-calculated premium verification.
- **Regression & Static Checks:**
  - Re-run `test-mitra-edge-function.mjs`, `test-mobile-mitra-integration.mjs`, `test-pay-edge-function.mjs`, `test-mobile-pay-integration.mjs`.
  - Babel parse check across all modified `src/` files + strict `tsc` on any new `.ts` Edge handler + `npx.cmd expo export --platform android` bundle test + secret scan.
- **Manual Android Verification:**
  - Verify all 5 tabs + new sheets match `DESIGN.html` navy-gold styling and `Mukta` typography in both English and Hindi (no clipping or modal stacking freezes).
  - Verify app restart preserves Mitra chat history and pending/completed payments.
  - Verify Android local notification permission dialog + scheduled reminder inspection cleanly in a Development Build / EAS `.apk` (noting Expo Go SDK 58 notification behavior).

---

## 10. Dependencies, Risks & Unresolved Decisions Requiring Approval

### Key Decisions Before Coding Starts
1. **Mitra Chat Persistence Storage (`chat_messages` absent):**
   - **Decision Needed:** Confirm whether **per-user `AsyncStorage` persistence (zero DB/migration changes)** satisfies Mission 5.3's requirement *"using the existing database structure / avoid unnecessary database schema changes"*, OR whether you explicitly approve adding **Migration `0006`** for a remote `public.chat_messages` table (`auth.uid() = user_id` RLS).
2. **Add Existing Policy Write Path (`policies` is client `SELECT`-only):**
   - **Decision Needed:** Confirm whether to implement **Option 1A** (new Edge Function `add-demo-policy` with `verify_jwt: true` — zero schema changes assuming `service_role` `INSERT` privilege verified, requires deploying 1 Edge Function) **OR Option 1B** (approved Migration `0006` with `SECURITY DEFINER` RPC `create_synthetic_demo_policy`).
3. **Notification Package (`expo-notifications`) Scope:**
   - Confirm approving installing `expo-notifications` (`npx expo install expo-notifications`) in `package.json`. **Risk note:** In modern Expo SDKs (SDK 53+), Expo Go on Android may restrict or warn on certain notification APIs compared to a Development Build / EAS `.apk` — local scheduling logic should guard gracefully inside Expo Go without crashing and verify fully on the `.apk` / dev client.
