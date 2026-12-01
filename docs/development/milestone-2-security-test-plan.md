# MyLIC — Milestone 2 Database Security & RLS Test Plan

> **Purpose:** Verify all Milestone 2 schema constraints, triggers, tightened RLS policies, and SQL `REVOKE`/`GRANT` rules against the live Supabase project once migrations are approved and pushed.  
> **Rule:** Never weaken RLS or grants to make tests pass. Never put `SUPABASE_SERVICE_ROLE_KEY` in mobile code or Git.

---

## 1. Test Environment & Isolation

- **Clients used in verification script (temporary test runner executed locally in memory, not committed with secrets):**
  - **Anon client (`EXPO_PUBLIC_SUPABASE_ANON_KEY`)** — simulates unauthenticated mobile requests.
  - **User A JWT client** — signed-in synthetic test user A (`test-a-...`).
  - **User B JWT client** — signed-in synthetic test user B (`test-b-...`).
  - **Server-only admin/service client** *(used only inside the Node test runner via temporary env var or SQL test session, never in `src/`)* — simulates Supabase Auth admin setup/cleanup and `pay` Edge Function calling `record_verified_demo_payment`.

---

## 2. Test Matrix (Pass/Fail)

| Test ID | Security / Functional Check | Expected Result |
|---|---|---|
| **DB-01** | **Unauthenticated (`anon`) access blocked:** Query `plans`, `profiles`, `policies`, `nominees`, `payments` without JWT. | Rejected or `0 rows` on all 5 tables. |
| **DB-02** | **Plans seeded & read-only:** As User A, `SELECT` from `plans` returns 8 prototype sample plans (`demo_rate` matches spec, `verification_status = 'Prototype Sample — Unverified'`). Attempting `INSERT`/`UPDATE`/`DELETE` on `plans` as User A fails (`42501` permission denied). | `8` rows read; writes rejected. |
| **DB-03** | **Signup auto-seed & fallback resilience:** Create User A (with `full_name`) and User B (with missing/empty `raw_user_meta_data` to verify fallback). | Each gets `1` `profiles` row (`profile_badge_label = 'Demo Profile'`), `3` synthetic `policies`, and `2` synthetic `nominees` totalling `100%`. |
| **DB-04** | **Cross-user RLS isolation (`User A` vs `User B`):** Query `profiles`, `policies`, `nominees`, `payments` as User A filtering for User B's `id`/`user_id`; attempt `UPDATE`/`DELETE` on User B's `profiles`/`nominees`. | `0` rows returned; `0` rows modified / rejected. |
| **DB-05** | **Profile column restriction:** As User A, `UPDATE profiles SET preferred_language = 'hi'` succeeds; attempting `UPDATE profiles SET profile_badge_label = 'KYC Verified'` or `demo_customer_code = 'HACK'` fails (`42501` / check constraint). | Allowed columns update; locked columns rejected. |
| **DB-06** | **Payment-sensitive policy fields locked:** As User A, attempt `UPDATE policies SET premiums_paid = 99`, `status = 'Paid up'`, `next_due_date = '2099-01-01'`, `INSERT INTO policies`, and `DELETE FROM policies`. | All rejected by PostgreSQL (`42501` permission denied). |
| **DB-07** | **Payment ledger tamper protection:** As User A, attempt `INSERT INTO payments (...)` (forged `simulated_success` / `test_verified`), `UPDATE payments`, and `DELETE FROM payments`. | All rejected (`42501` permission denied). |
| **DB-08** | **Direct client RPC blocked:** As User A (authenticated JWT), attempt `supabase.rpc('record_verified_demo_payment', ...)` directly. | Rejected (`42501` permission denied for `authenticated`). |
| **DB-09** | **Nominee validation & concurrency safety:** As User A (starts with 60% + 40% = 100%): (a) attempt `INSERT` 10% nominee → rejected (`> 100%`); (b) delete 40% nominee → succeeds (total 60%); (c) fire two concurrent `INSERT`s of `30%` each via `Promise.all` → exactly 1 succeeds (total 90%) and 1 fails (`> 100%`); (d) attempt `UPDATE` existing 60% nominee to `80%` when total would exceed 100% → rejected. | Concurrent sum never exceeds `100%`; deletes/updates handled cleanly. |
| **DB-10** | **Payment history retention (`ON DELETE RESTRICT`):** Record 1 server-validated demo payment via `record_verified_demo_payment`; then attempt server-side `DELETE FROM policies WHERE id = <paid_policy>` and `DELETE FROM profiles WHERE id = <user_a>`. | Both blocked by foreign key `ON DELETE RESTRICT` (`23503`). |
| **DB-11** | **Server-side payment validation & strict idempotency (`record_verified_demo_payment`):** (a) Call with User A + User B's policy → rejected; (b) Call `simulated_demo` with missing `p_expected_amount` (`NULL`) → rejected; (c) Call with `p_expected_amount = 1` (mismatch vs. DB policy premium) → rejected; (d) Call with `p_currency = 'USD'` → rejected; (e) Call `razorpay_test` with `p_signature_verified = false` → rejected; (f) Call `simulated_demo` with valid `p_expected_amount` and `idempotency_key` → succeeds (`premiums_paid` increments by `1`); (g) Replay exact same `idempotency_key` with matching `user_id`, `policy_id`, `mode`, `p_expected_amount`, and `order_id` (plus concurrent `Promise.all` replay) → returns `is_duplicate = true`, `premiums_paid` incremented only **once**; (h) Reuse same `idempotency_key` with a different amount → rejected (`23505`/`22023`); (i) Reuse same `idempotency_key` with a different `mode` (`razorpay_test` vs. `simulated_demo`) or different `order_id` → rejected (`23505`). | All invalid inputs & mismatched key-reuse attempts rejected; valid duplicate replays succeed without double-incrementing. |
| **DB-12** | **Repeatability:** Re-run `202612010002_seed_plans.sql` after setting a test `source_url` & `last_verified_at` on 1 plan row. | Verified row is preserved untouched; unverified rows remain safe. |
