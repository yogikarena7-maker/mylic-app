# MyLIC — Mission 5.4A Database RBAC & Security Report

**Date:** 2026-12-04  
**Migration Prepared (Local Only — Not Applied):** `supabase/migrations/202612040007_mission_5_4_admin_rbac.sql`  
**SQL Security Test Suite Prepared (Local Only — Not Executed Remotely):** `supabase/tests/milestone5_4_admin_rbac_checks.sql`

---

## 1. Pre-Implementation Baseline Audit (`0001`–`0006`)

- **Customer Tables (`0001`–`0006`):**
  - `plans`: `authenticated` `SELECT` only (`plans_select_authenticated`).
  - `profiles`: `authenticated` `SELECT` + `UPDATE (full_name, preferred_language, reminders_enabled)` scoped to `auth.uid() = id`.
  - `policies`: `authenticated` `SELECT` only (`policies_select_own`, `auth.uid() = user_id`), writes via `create_synthetic_demo_policy` & `record_verified_demo_payment`.
  - `nominees`: `authenticated` CRUD (`auth.uid() = user_id`).
  - `payments`: `authenticated` `SELECT` only (`payments_select_own`, `auth.uid() = user_id`), `ON DELETE RESTRICT`, writes via `record_verified_demo_payment` (`service_role`).
- **Critical Schema Conflict Identified & Resolved Safely (`0005` RAG Tables):**
  - `supabase/tests/milestone4_rag_security_checks.sql` explicitly requires **zero** client-facing RLS policies and **zero** `authenticated` `SELECT` grants on `public.rag_documents` and `public.rag_chunks`.
  - Granting `SELECT` on `rag_documents`/`rag_chunks` to `authenticated` (as sketched in the initial planning doc) would conflict with Milestone 4's verified security invariants.
  - **Resolution:** Kept `rag_documents` and `rag_chunks` completely sealed (`0` `authenticated` table privileges, `0` RLS policies) and exposed read-only RAG metrics & document inventory exclusively via `SECURITY DEFINER` RPCs (`admin_get_overview_metrics()` and `admin_list_rag_documents()`) gated internally by `public.is_active_admin()`.

---

## 2. Database Objects Added in Migration `0007`

1. **`public.admin_users`:** `user_id` (PK -> `auth.users`), `role` (`CHECK (role = 'admin')`), `is_active`, `created_at`. RLS enabled; `REVOKE ALL FROM PUBLIC, anon, authenticated`.
2. **`public.is_active_admin()`:** `SECURITY DEFINER`, `SET search_path = ''`, verifies `auth.uid()` against `admin_users` (`role = 'admin'`, `is_active = true`). Executed only by `authenticated`.
3. **`public.get_admin_session_status()`:** Returns `(user_id, is_admin, role)` safely without exposing `admin_users` (returns `is_admin = false` for ordinary customers or inactive admins).
4. **`public.admin_audit_logs`:** Append-only table (`id`, `admin_user_id`, `action`, `target_table`, `target_id`, `details`, `created_at`). `authenticated` has `SELECT` only (`admin_audit_logs_select_admin`); zero client `INSERT`/`UPDATE`/`DELETE` grants or RPCs.
5. **Additive Admin Read RLS Policies (Customer RLS Untouched):** `profiles_select_admin`, `policies_select_admin`, `payments_select_admin`, `nominees_select_admin`, `admin_audit_logs_select_admin`.
6. **Scoped Admin RPCs (`SECURITY DEFINER`, `SET search_path = ''`, `42501` if `!is_active_admin()`):**
   - `admin_get_overview_metrics()`
   - `admin_list_rag_documents()`
   - `admin_update_plan_metadata(p_plan_id, p_tag, p_summary, p_is_popular, p_verification_status, p_source_url)` (+ audit log)
   - `admin_toggle_rag_document_active(p_document_id, p_is_active)` (+ audit log)

---

## 3. Manual Administrator Provisioning (After Approved Migration `0007`)

Never create admin accounts via frontend or client metadata. After Migration `0007` is approved and pushed, run inside **Supabase SQL Editor**:

```sql
-- 1. Create or identify the dedicated admin auth user in Supabase Auth Dashboard first
-- 2. Provision via user_id (or email lookup):
INSERT INTO public.admin_users (user_id, role, is_active)
SELECT id, 'admin', true
FROM auth.users
WHERE email = '<dedicated-admin-email>'
ON CONFLICT (user_id) DO UPDATE SET is_active = true;
```

---

## 4. Test Coverage (`milestone5_4_admin_rbac_checks.sql`)

- **Status:** Prepared & statically verified locally (`3/3` in `scripts/test-mission5-4-admin.mjs`); **NOT YET EXECUTED REMOTELY** (pending Migration `0007` approval).
- Covers inside `BEGIN; ... ROLLBACK;`: `anon`/`PUBLIC` denials, `admin_users` isolation, spoofed `user_metadata` rejection (`is_admin = false`), cross-customer isolation (`Customer A` vs `Customer B`), `admin_audit_logs` append-only enforcement, inactive admin rejection, active admin monitoring + scoped RPCs generating audit rows, and Milestone 4 zero-RAG-table-privilege preservation.
