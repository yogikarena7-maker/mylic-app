# MyLIC — Milestone 2 Final Report (Database & Security)

**Status:** **COMPLETE & VERIFIED** *(Migrations `202612010001`–`202612010004` are applied on `ytkagcuobuatypecrxuh`, `DB-01`–`DB-11` passed in live Node verification, `DB-04`/`DB-09`/`DB-10`/`DB-11`/`DB-12` passed in rolling-back SQL verification, and synthetic test data was cleaned up.)*  
**Target Supabase Project Ref:** `ytkagcuobuatypecrxuh`

---

## 1. Deployed Migrations (`ytkagcuobuatypecrxuh`)

Confirmed via `npx.cmd supabase migration list --linked`:
1. `202612010001_initial_schema.sql` — Schema, constraints, triggers, RLS, and least-privilege `authenticated` grants.
2. `202612010002_seed_plans.sql` — 8 prototype sample plans with non-destructive `ON CONFLICT` guard.
3. `202612010003_auth_and_payment_functions.sql` — `handle_new_user()` signup trigger and `record_verified_demo_payment(...)` (`SECURITY DEFINER`).
4. `202612010004_grant_service_role_table_privileges.sql` — Minimum required `service_role` table grants (`USAGE` on `public`; `SELECT, DELETE` on `policies` and `profiles`; `SELECT` only on `payments`, `plans`, `nominees`).

---

## 2. Live Verification Results (`DB-01` through `DB-12`)

- **Node Security Suite (`node scripts/test-milestone2-rls.mjs`):** `PASS = 11`, `FAIL = 0`, `NOT_RUN = 1` (`DB-12` intentionally delegated to SQL).
  - `Cleanup status: FAILED` during the Node run confirmed `ON DELETE RESTRICT` blocked `auth.admin.deleteUser` on both synthetic users (`2c7573ab-f8a4-4e6f-9842-95583320f8b4`, `c0570f0d-dcfb-42ea-be5a-2eb267d97eef`) because synthetic payments existed.
- **Admin Cleanup (`npx.cmd supabase db query --remote --yes -f supabase/tests/cleanup_synthetic_test_data.sql`):** Executed cleanly (exit code `0`), removing the synthetic demo payments and synthetic test users.
- **SQL Security Checks (`npx.cmd supabase db query --remote --yes -f supabase/tests/milestone2_security_checks.sql`):** Executed cleanly (exit code `0`) inside `BEGIN ... ROLLBACK`, verifying `DB-04`, `DB-09`, `DB-10`, `DB-11`, and `DB-12`.

| Test ID | Verification Script(s) | Final Result | Verification Scope |
|---|---|---|---|
| **DB-01** | `scripts/test-milestone2-rls.mjs` | **PASS** | Anonymous access blocked (`42501`) across all 5 tables. |
| **DB-02** | `scripts/test-milestone2-rls.mjs` | **PASS** | Authenticated user reads all 8 prototype sample plans (`is_demo_sample = true`). |
| **DB-03** | `scripts/test-milestone2-rls.mjs` | **PASS** | Authenticated `INSERT`, `UPDATE`, and `DELETE` on `plans` denied (`42501`). |
| **DB-04** | `scripts/test-milestone2-rls.mjs` & `milestone2_security_checks.sql` | **PASS** | Signup trigger creates profile (`Demo Profile`), fallback name, 3 synthetic policies, and 2 nominees (`100%`). |
| **DB-05** | `scripts/test-milestone2-rls.mjs` | **PASS** | Cross-user RLS isolation confirmed (`userBOwnPayments=1` visible to User B, `0` rows visible to User A). |
| **DB-06** | `scripts/test-milestone2-rls.mjs` | **PASS** | Protected `profiles` & `policies` fields and direct `DELETE` blocked (`42501`). |
| **DB-07** | `scripts/test-milestone2-rls.mjs` | **PASS** | Direct client `INSERT`, `UPDATE`, and `DELETE` on `payments` rejected (`42501`). |
| **DB-08** | `scripts/test-milestone2-rls.mjs` | **PASS** | Direct client `record_verified_demo_payment` RPC denied (`permission denied for function`). |
| **DB-09** | `scripts/test-milestone2-rls.mjs` & `milestone2_security_checks.sql` | **PASS** | Nominee `<=100%` trigger (`23514`) & concurrency lock (`raceSuccess=1`, `raceRejected23514=true`, `finalSum=90`). |
| **DB-10** | `scripts/test-milestone2-rls.mjs` & `milestone2_security_checks.sql` | **PASS** | Payment ownership, amount, currency, signature validation, and `ON DELETE RESTRICT` (`23503`) on `policies` & `profiles`. |
| **DB-11** | `scripts/test-milestone2-rls.mjs` & `milestone2_security_checks.sql` | **PASS** | Payment idempotency replay (`is_duplicate = true`), single increment, and mismatched reuse rejection (`22023`/`23505`). |
| **DB-12** | `supabase/tests/milestone2_security_checks.sql` | **PASS** | Reproduced `202612010002_seed_plans.sql` `ON CONFLICT` guard verified inside `BEGIN ... ROLLBACK` (`NOT_RUN` in Node). |
