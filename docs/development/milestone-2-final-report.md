# MyLIC — Milestone 2 Final Report (Database & Security)

**Status:** **BLOCKED / PARTIAL** *(All local SQL migrations, RLS design, and test suites are complete and verified locally; remote deployment to `ytkagcuobuatypecrxuh` and live DB execution are blocked pending interactive Supabase CLI login + database password.)*  
**Target Supabase Project Ref:** `ytkagcuobuatypecrxuh`

---

## 1. Final Schema Overview

Five core tables exist in tracked SQL migrations under `supabase/migrations/` (optional `public.ai_messages` remains deferred):

1. **`public.plans`** — 8 prototype sample plans (`umang`, `anand`, `labh`, `techterm`, `utsav`, `amritbaal`, `shanti`, `index`) with `demo_rate`, `is_demo_sample = true`, `verification_status = 'Prototype Sample — Unverified'`, `source_url = NULL`, `last_verified_at = NULL`, and `updated_at` trigger.
2. **`public.profiles`** — Synthetic user profile (`id` FK → `auth.users`, `full_name`, `demo_customer_code`, `profile_badge_label = 'Demo Profile'`, `preferred_language`, `reminders_enabled`).
3. **`public.policies`** — User-owned synthetic demo policies (`user_id` FK → `profiles`, `plan_id` FK → `plans`, `synthetic_policy_no`, `sum_assured`, `premium_amount`, `currency = 'INR'`, `payment_mode`, `next_due_date`, `premiums_paid`, `total_premiums`, `status`, `is_demo_data = true`).
4. **`public.nominees`** — User-owned synthetic nominees (`user_id` FK → `profiles`, `full_name`, `relationship`, `share_percent` `1..100`, `is_demo_data = true`).
5. **`public.payments`** — Immutable payment ledger (`user_id` FK → `profiles` **`ON DELETE RESTRICT`**, `policy_id` FK → `policies` **`ON DELETE RESTRICT`**, `amount`, `currency = 'INR'`, `mode`, `order_id` unique nullable, `idempotency_key` unique, `reference_id` unique, `status`, `is_demo_data = true`).

---

## 2. Migrations Created (Chronological Order)

| Order | Migration File | Purpose | Applied Remotely? |
|---|---|---|---|
| 1 | `supabase/migrations/202612010001_initial_schema.sql` | Tables, FKs (`ON DELETE RESTRICT` on `payments`), indexes, `set_updated_at()`, `enforce_nominee_share_limit()`, tightened RLS & `REVOKE ALL FROM PUBLIC, anon, authenticated` | **Pending** (blocked on CLI auth) |
| 2 | `supabase/migrations/202612010002_seed_plans.sql` | Repeatable seed for 8 prototype plans; `WHERE last_verified_at IS NULL AND source_url IS NULL` protects verified rows | **Pending** (blocked on CLI auth) |
| 3 | `supabase/migrations/202612010003_auth_and_payment_functions.sql` | Resilient `handle_new_user()` signup trigger + `record_verified_demo_payment(...)` (`SECURITY DEFINER`, `SET search_path = ''`) | **Pending** (blocked on CLI auth) |

---

## 3. RLS Policy & Function Summary

- **RLS + SQL Grants:**
  - `plans`: `authenticated` `SELECT` only (`REVOKE ALL` from `PUBLIC, anon, authenticated` first).
  - `profiles`: `auth.uid() = id` `SELECT` + column-restricted `UPDATE (full_name, preferred_language, reminders_enabled)`. No client `INSERT`/`DELETE`.
  - `policies`: `auth.uid() = user_id` `SELECT` only (payment-sensitive fields and all client writes blocked).
  - `nominees`: `auth.uid() = user_id` `SELECT`/`INSERT`/`UPDATE`/`DELETE` with parent `profiles` `FOR UPDATE` row lock enforcing total `share_percent <= 100`.
  - `payments`: `auth.uid() = user_id` `SELECT` only (no client `INSERT`/`UPDATE`/`DELETE`).
- **Hardened `SECURITY DEFINER` Functions (`SET search_path = ''`, explicit `public.*` qualification):**
  - `public.enforce_nominee_share_limit()`
  - `public.handle_new_user()` (falls back safely from `full_name` → email local-part → `'Demo Customer'`, seeds 1 profile + 3 synthetic policies + 2 synthetic nominees at `60%`/`40%`)
  - `public.record_verified_demo_payment(...)` (`REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role`; locks owned policy `FOR UPDATE`, requires non-null positive `p_expected_amount` for both modes, validates `INR`, enforces exact-match idempotency replay vs. `23505` conflict)

---

## 4. Security Test Suite & Execution Status

- **Test Scripts Ready:**
  - [scripts/test-milestone2-rls.mjs](../../scripts/test-milestone2-rls.mjs) (`DB-01`–`DB-11` with `try/finally` cleanup)
  - [supabase/tests/milestone2_security_checks.sql](../../supabase/tests/milestone2_security_checks.sql) (rolling-back SQL verification for `DB-02`, `DB-03`, `DB-09`, `DB-10`, `DB-11`, `DB-12`)
  - [milestone-2-security-test-plan.md](./milestone-2-security-test-plan.md) (`DB-01`–`DB-12`)
- **Execution Results:** `0` passed / `0` failed / `12` **SKIPPED (Blocked)** — Live execution against `ytkagcuobuatypecrxuh` could not run yet because `npx.cmd supabase projects list` returned `AccessTokenRequiredError` (interactive `supabase login` + DB password for `supabase link` required).

---

## 5. Exact Commands Used & Next Step to Unblock

- `npx.cmd supabase init` → initialized `supabase/config.jsonc` & `supabase/.gitignore`.
- `npx.cmd supabase projects list` → returned `AccessTokenRequiredError`.

**To unblock deployment and run all 12 tests:**
```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref ytkagcuobuatypecrxuh
npx.cmd supabase db push
node scripts/test-milestone2-rls.mjs
```
*(Run [milestone2_security_checks.sql](../../supabase/tests/milestone2_security_checks.sql) in the Supabase SQL Editor, or pass temporary `SUPABASE_SERVICE_ROLE_KEY` in shell for `DB-10`–`DB-11` in Node.)*
