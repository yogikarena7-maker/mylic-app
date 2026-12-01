# MyLIC — Milestone 2 Final Report (Database & Security)

**Status:** **PARTIALLY COMPLETE** *(Remote migrations `0001`–`0003` are applied and verified via remote `--read-only` catalog audits, and `DB-01` passed live over HTTPS; `DB-02`–`DB-12` execution is blocked by Supabase Auth public `email rate limit exceeded`, missing temporary `SUPABASE_SERVICE_ROLE_KEY` in shell, and `HostedMutationConsentRequiredError` on non-read-only `supabase db query --remote`.)*  
**Target Supabase Project Ref:** `ytkagcuobuatypecrxuh`

---

## 1. Remote Deployment & Catalog Audit (Verified)

1. **`npx.cmd supabase migration list --linked`:** Confirmed `202612010001`, `202612010002`, and `202612010003` are applied remotely on `ytkagcuobuatypecrxuh`.
2. **Tables & RLS (`pg_class`):** `plans`, `profiles`, `policies`, `nominees`, `payments` all exist with `relrowsecurity = true`.
3. **RLS Policies (`pg_policies`):** All 9 policies verified (`plans_select_authenticated`, `profiles_select_own`, `profiles_update_own`, `policies_select_own`, `nominees_select_own`, `nominees_insert_own`, `nominees_update_own`, `nominees_delete_own`, `payments_select_own`).
4. **Table ACLs (`pg_class.relacl`):** Zero `PUBLIC` or `anon` grants; `authenticated` has `r` only on `plans`, `policies`, `payments`, `profiles` (plus column `UPDATE`), and `arwd` on `nominees`.
5. **Hardened Functions (`pg_proc`):** `enforce_nominee_share_limit`, `handle_new_user`, and `record_verified_demo_payment` all verified `prosecdef = true` and `proconfig = ["search_path=\"\""]`.
6. **Triggers (`pg_trigger`):** `on_auth_user_created` (`auth.users`), `trg_nominees_share_limit` (`nominees`), and all 4 `trg_*_updated_at` triggers verified.
7. **Seed Data (`public.plans`):** `plan_count = 8`, `demo_count = 8`.

---

## 2. Test Runner Fixes Applied

1. Fixed ESM import error in [scripts/test-milestone2-rls.mjs](../../scripts/test-milestone2-rls.mjs) (`require` → `import`).
2. Updated synthetic test domain in [scripts/test-milestone2-rls.mjs](../../scripts/test-milestone2-rls.mjs) and [milestone-2-security-test-plan.md](./milestone-2-security-test-plan.md) (`@example.com` → `@mylic-academic.dev`) because Supabase Auth rejected `@example.com`.
3. Expanded [milestone2_security_checks.sql](../../supabase/tests/milestone2_security_checks.sql) to explicitly assert wrong-owner rejection, mismatched amount, non-`INR` currency, unverified Razorpay signature, and `ON DELETE RESTRICT` on `profiles`.

---

## 3. Security Test Results (`DB-01` through `DB-12`)

| Test ID | Result | Observed Evidence / Blocker |
|---|---|---|
| **DB-01** | **PASS** | Live `node scripts/test-milestone2-rls.mjs`: anonymous access blocked across all 5 tables (`plans:err, profiles:err, policies:err, nominees:err, payments:err`). |
| **DB-02** | **BLOCKED** | Blocked in `test-milestone2-rls.mjs` by Supabase Auth `email rate limit exceeded` on public `signUp` (remote `public.plans` verified `8` rows via `--read-only`). |
| **DB-03** | **BLOCKED** | Same `email rate limit exceeded` blocker for creating User A JWT (`pg_class.relacl` confirms `authenticated=r` only on `plans`). |
| **DB-04** | **BLOCKED** | Same `email rate limit exceeded` blocker; requires `SUPABASE_SERVICE_ROLE_KEY` or `--yes` for `milestone2_security_checks.sql`. |
| **DB-05** | **BLOCKED** | Same `email rate limit exceeded` blocker for User A / User B JWTs. |
| **DB-06** | **BLOCKED** | Same `email rate limit exceeded` blocker (`pg_class.relacl` confirms `authenticated=r` on `policies`/`profiles` + `profiles_update_own` policy). |
| **DB-07** | **BLOCKED** | Same `email rate limit exceeded` blocker (`pg_class.relacl` confirms `authenticated=r` only on `payments`). |
| **DB-08** | **BLOCKED** | Same `email rate limit exceeded` blocker for User A JWT. |
| **DB-09** | **BLOCKED** | Same `email rate limit exceeded` blocker (`trg_nominees_share_limit` verified present on `nominees`). |
| **DB-10** | **BLOCKED** | `SUPABASE_SERVICE_ROLE_KEY` not present in shell env; `supabase db query --remote -f ...` returned `HostedMutationConsentRequiredError` (`--yes` requires user consent). |
| **DB-11** | **BLOCKED** | Same blocker as `DB-10`. |
| **DB-12** | **BLOCKED** | Same `HostedMutationConsentRequiredError` blocker for `milestone2_security_checks.sql`. |

---

## 4. How to Complete the Blocked Live Tests

Run **either** of these in your own PowerShell terminal (never paste secrets into chat):

- **Option A — Full Node Client + RPC Suite (`DB-01`–`DB-11`):**
  ```powershell
  $env:SUPABASE_SERVICE_ROLE_KEY = "<your-service-role-key>"
  node scripts/test-milestone2-rls.mjs
  Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
  ```
- **Option B — Rolling-Back SQL Verification (`DB-02`, `DB-03`, `DB-04`, `DB-09`, `DB-10`, `DB-11`, `DB-12`):**
  ```powershell
  npx.cmd supabase db query --remote --yes -f supabase/tests/milestone2_security_checks.sql
  ```
