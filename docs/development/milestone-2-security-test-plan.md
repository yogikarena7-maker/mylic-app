# MyLIC — Milestone 2 Database Security & RLS Test Plan

> **Purpose:** Verify all Milestone 2 schema constraints, triggers, tightened RLS policies, and SQL `REVOKE`/`GRANT` rules against the live Supabase project once migrations are pushed.  
> **Rule:** Never weaken RLS or grants to make tests pass. Never put `SUPABASE_SERVICE_ROLE_KEY` in mobile code, `.env`, or Git.

---

## 1. Test Environment & Isolation

- **Clients used in [scripts/test-milestone2-rls.mjs](../../scripts/test-milestone2-rls.mjs) and [milestone2_security_checks.sql](../../supabase/tests/milestone2_security_checks.sql):**
  - **Anon client (`EXPO_PUBLIC_SUPABASE_ANON_KEY`)** — simulates unauthenticated mobile requests.
  - **User A JWT client** — dedicated synthetic test user A (`mylic.test.a.<ts>@mylic-academic.dev`).
  - **User B JWT client** — dedicated synthetic test user B (`mylic.test.b.<ts>@mylic-academic.dev`).
  - **Server-only admin/service client** *(used only via temporary shell env var or SQL session, never in `src/`)* — simulates Supabase Auth admin setup/cleanup in a `try/finally` block and `pay` Edge Function calling `record_verified_demo_payment`.

---

## 2. Test Matrix (DB-01 through DB-12)

| Test ID | Security / Functional Check | Expected Result |
|---|---|---|
| **DB-01** | **Anonymous access blocked:** Query `plans`, `profiles`, `policies`, `nominees`, `payments` without JWT. | Rejected or `0 rows` on all 5 tables. |
| **DB-02** | **Authenticated users can read plans:** As User A, `SELECT` from `plans` returns all 8 seeded prototype sample plans (`is_demo_sample = true`). | `8` rows returned. |
| **DB-03** | **Authenticated users cannot modify plans:** As User A, attempt `INSERT`, `UPDATE`, and `DELETE` on `plans`. | All rejected (`42501` permission denied). |
| **DB-04** | **Signup creates expected profile & synthetic records:** Create User A (with `full_name`) and User B (with empty `raw_user_meta_data` fallback). | Each receives `1` `profiles` row (`profile_badge_label = 'Demo Profile'`), `3` synthetic `policies`, and `2` synthetic `nominees` totalling `100%`. |
| **DB-05** | **Cross-user data access blocked:** Query `profiles`, `policies`, `nominees`, `payments` as User A for User B's ID; attempt `UPDATE` on User B's `profiles`. | `0` rows returned; `0` rows modified. |
| **DB-06** | **Protected profile & policy fields locked:** As User A, `UPDATE profiles SET preferred_language = 'hi'` succeeds; `UPDATE profiles` on `profile_badge_label` / `demo_customer_code`, `DELETE` on `profiles`, `INSERT`/`DELETE` on `policies`, and `UPDATE` on `policies` (`premiums_paid`, `status`, `next_due_date`, `premium_amount`) fail. | Allowed profile fields update; all protected fields & writes rejected. |
| **DB-07** | **Payment records tamper protection:** As User A, attempt direct `INSERT`, `UPDATE`, and `DELETE` on `payments`. | All rejected (`42501` permission denied). |
| **DB-08** | **Direct execution of sensitive payment RPC blocked:** As User A (authenticated JWT), call `supabase.rpc('record_verified_demo_payment', ...)`. | Rejected (`42501` permission denied for `authenticated`). |
| **DB-09** | **Nominee allocation validation & concurrency safety:** Exceeding 100% rejected; `DELETE` reduces total cleanly; concurrent `Promise.all` inserts of `30%` each from `60%` base allow at most 1 (`<= 100%`). | Concurrent sum never exceeds `100%`. |
| **DB-10** | **Payment validation, ownership & retention (`ON DELETE RESTRICT`):** Reject wrong policy owner, missing `p_expected_amount` (`NULL`) for `simulated_demo`, mismatched amount (`1`), non-`INR` currency (`USD`), and unverified Razorpay signature; valid call succeeds; `DELETE` on paid `policies` or `profiles` blocked by `ON DELETE RESTRICT`. | Invalid inputs and destructive deletes rejected. |
| **DB-11** | **Payment idempotency & replay protection:** Concurrent/sequential duplicate replay with matching `user_id`, `policy_id`, `mode`, `p_expected_amount`, and `order_id` returns `is_duplicate = true` without double-incrementing `premiums_paid`; reusing same `idempotency_key` with different amount, `mode`, or `order_id` is rejected (`23505`). | Valid replay idempotent; mismatched reuse rejected. |
| **DB-12** | **Seed migration repeatability & plan integrity:** Re-run `202612010002_seed_plans.sql` after populating `source_url` & `last_verified_at` on 1 plan row. | Verified plan row preserved untouched; unverified sample rows remain intact (`8` total). |
