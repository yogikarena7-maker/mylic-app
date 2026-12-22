# MyLIC — Mission 5.4: Web Admin Panel Scope Review & Implementation Plan

**Document Status:** Planning & Inspection Only (No Source Code, Migrations, or Dependencies Modified)  
**Project:** MyLIC — Independent Academic BCA Semester 6 Prototype  
**Baseline:** Milestones 1–4 Complete + Mission 5.2 (`pay` v1) + Mission 5.3 (`0006` deployed & SQL-verified)

---

## 1. Existing Scope Findings

1. **Original Phase 1 Exclusions:**
   - [`docs/phase-1/01-project-charter.md`](phase-1/01-project-charter.md) (Section 7): Explicitly excluded *"Separate web admin portal, agent portal, NestJS/FastAPI backend, Docker setup, or AI document OCR"* to protect the single-developer 30-day schedule and Day 24 feature freeze.
   - [`docs/phase-1/02-requirements-and-scope.md`](phase-1/02-requirements-and-scope.md) (Section 5): Defined **only 1 runtime user role** (`Authenticated Demo Customer`), explicitly excluding Admin, Agent, and Underwriter roles.
   - [`docs/phase-1/05-technical-architecture.md`](phase-1/05-technical-architecture.md): Excluded any admin web dashboard (`RISK-11`).
2. **Current Implementation State (`0001`–`0006`):**
   - Zero web/admin code exists anywhere in the repository.
   - Existing RLS enforces customer isolation (`auth.uid() = user_id` on `profiles`, `policies`, `nominees`, `payments`), `authenticated` read-only on `plans`, and `service_role`-only access on `rag_documents` and `rag_chunks` (`0005`).
   - All payment writes (`record_verified_demo_payment`) and synthetic policy additions (`create_synthetic_demo_policy`) are strictly gated behind `SECURITY DEFINER` RPCs.

---

## 2. Fit Assessment: Should an Admin Panel Be Added?

- **Against the original 30-day charter:** An Admin Panel was **out of scope** by design so the student developer could deliver a verified Android APK and viva documentation cleanly.
- **In the context of Milestone 5 (post-core extension):** Because the mobile app, Mitra RAG, simulated payments (`pay`), and Mission 5.3 features are already implemented, adding a **lean, isolated Web Admin Panel (`admin-web/`)** is **architecturally feasible and valuable for viva demonstration** (inspecting synthetic portfolios, payment logs, plan catalog, and RAG corpus status) **only if** it stays strictly separated from the mobile app and does not delay the EAS `.apk` E2E testing and final submission docs.

---

## 3. Recommendation: Conditional Inclusion (Lean Academic Admin MVP)

- **Recommendation:** **Include a lean, security-hardened `admin-web/` console** (React + Vite + JavaScript) **ONLY** under strict scope boundaries:
  - Keep customer/policy/payment views **read-only** (never bypassing the immutable `payments` ledger or `record_verified_demo_payment` / `create_synthetic_demo_policy` invariants).
  - Use a dedicated `public.admin_users` allowlist + additive `is_active_admin()` RLS policies so **zero existing customer RLS policies are altered or weakened**.
  - *(If time before viva/submission is tight, skip `admin-web/` and proceed directly to Mission 5.5 EAS `.apk` testing and final documentation.)*

---

## 4. Proposed Features & Scope Boundaries

| Proposed Feature | Decision | Scope & Boundary |
| :--- | :--- | :--- |
| **Dashboard Overview & Stats** | **Include (Read-Only)** | Aggregate counts: synthetic users, synthetic policies, total simulated payments (`INR`), and active RAG documents/chunks. |
| **Synthetic Customer & Policy Monitoring** | **Include (Read-Only)** | View `profiles` (`demo_customer_code`, `preferred_language`, `reminders_enabled`) and `policies` (`synthetic_policy_no`, `status`, `premiums_paid`). **No** editing customer balances/installments. |
| **Payment Transaction Monitoring** | **Include (Read-Only)** | Inspect `payments` ledger (`reference_id`, `mode`, `status`, `amount`, `paid_at`). **No** deleting or altering payment rows. |
| **Plan Management (`plans`)** | **Include (Scoped Edit)** | View all 8 plans; allow admin to toggle `is_popular`, edit `summary` / `tag` / `verification_status` / `source_url` cleanly with audit logging. |
| **RAG Knowledge-Base Management** | **Include (Read + Toggle Active)** | View `rag_documents` & chunk counts (`10` docs / `19` chunks) and toggle `is_active`. *(Full re-embedding stays in `scripts/ingest-rag-docs.mjs` so `GEMINI_API_KEY` is never needed in `admin-web/`.)* |
| **Basic Audit Logs** | **Include** | Append-only `admin_audit_logs` recording admin login checks and plan/RAG metadata changes. |
| **Customer Impersonation / Destructive Deletes** | **Exclude** | No user deletion, no password resets, no real PII, and no payment overrides. |

---

## 5. Architecture & Security Design

### Directory & Tech Stack (`admin-web/` — Isolated Workspace)
- `admin-web/package.json` (React + Vite + `@supabase/supabase-js` + Tailwind CSS — completely separate from root Expo `package.json`)
- `admin-web/.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` **only** — **never** `SUPABASE_SERVICE_ROLE_KEY`)
- `admin-web/src/lib/supabase.js`
- `admin-web/src/context/AdminAuthContext.jsx`
- `admin-web/src/pages/` (`LoginPage.jsx`, `OverviewPage.jsx`, `CustomersPoliciesPage.jsx`, `PlansPage.jsx`, `PaymentsPage.jsx`, `RagKnowledgePage.jsx`, `AuditLogsPage.jsx`)

### Admin Role & Privilege Escalation Protection
1. **Dedicated Allowlist Table (`public.admin_users`):**
   - `REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated;` — **no client can ever read or write `admin_users` directly**.
   - Admins are provisioned **only** by the database owner (`postgres`) via SQL Editor (`INSERT INTO public.admin_users (user_id, role, is_active) ...`).
   - **Never** trust `user_metadata`, client-supplied role flags, or `profiles` updates for admin privileges.
2. **Server-Side Helper (`public.is_active_admin()`):**
   - `SECURITY DEFINER`, `SET search_path = ''`, checks `EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true)`.
   - `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;`
3. **Authentication & Authorization Flow in `admin-web/`:**
   - Admin signs in via `supabase.auth.signInWithPassword(...)`.
   - `AdminAuthContext` immediately calls `supabase.rpc("get_admin_session_status")`.
   - If `is_admin !== true` (e.g., an ordinary customer account signs in), `admin-web/` immediately calls `supabase.auth.signOut()` and displays `"Access Denied — Administrator privileges required"`.
   - Even if someone bypasses the frontend UI and queries Supabase REST directly with a customer JWT, Postgres RLS (`public.is_active_admin()`) returns **0 rows** for other users' data and rejects all admin RPC mutations with SQLSTATE `42501`.

---

## 6. Proposed Database Changes (Migration `0007` — Not Created Yet)

1. **New Tables:**
   - `public.admin_users (user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, role text NOT NULL DEFAULT 'admin' CHECK (role = 'admin'), is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now())` (RLS enabled, zero client policies).
   - `public.admin_audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), admin_user_id uuid NOT NULL REFERENCES public.admin_users(user_id), action text NOT NULL, target_table text NOT NULL, target_id text, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now())` (RLS enabled; `SELECT` via `is_active_admin()` only, inserts strictly inside `SECURITY DEFINER` admin RPCs).
2. **Additive Admin RLS Policies (Zero Changes to `0001`–`0006` Customer Policies):**
   - `profiles_select_admin`, `policies_select_admin`, `payments_select_admin`, `nominees_select_admin`, `rag_documents_select_admin`, `rag_chunks_select_admin` — each `FOR SELECT TO authenticated USING (public.is_active_admin())`.
3. **Narrowly Scoped Admin `SECURITY DEFINER` RPCs (`SET search_path = ''`):**
   - `get_admin_session_status()` → returns `{ is_admin, role }`.
   - `admin_update_plan_metadata(p_plan_id, p_summary, p_tag, p_is_popular, p_verification_status, p_source_url)` → verifies `is_active_admin()`, updates `plans`, logs to `admin_audit_logs`.
   - `admin_toggle_rag_document_active(p_document_id, p_is_active)` → verifies `is_active_admin()`, updates `rag_documents.is_active`, logs to `admin_audit_logs`.

### Impact on Existing Files
- Root Expo app (`App.js`, `src/`, `package.json`, `app.json`, `eas.json`, `DESIGN.html`), Edge Functions (`mitra`, `pay`), and Migrations `0001`–`0006`: **ZERO changes.**

---

## 7. Implementation Sequence (If Approved)

1. **Task 5.4A:** Draft Migration `0007` + SQL negative/positive security test file (`milestone5_4_admin_rbac_checks.sql`), review, and apply upon explicit approval.
2. **Task 5.4B:** Scaffold `admin-web/` (Vite + React + JS + Tailwind), `.env.example`, Supabase client, and `AdminAuthContext` login/rejection gate.
3. **Task 5.4C:** Build Read-Only Overview KPIs, Synthetic Customers & Policies viewer, and Payments Ledger monitor.
4. **Task 5.4D:** Build Plans metadata editor, RAG Knowledge-Base status/toggle page, and Audit Logs viewer.
5. **Task 5.4E:** Run security tests, `npm run build` in `admin-web/`, secret scan, and customer mobile regression checks.

---

## 8. Testing & Acceptance Criteria

- **SQL Security Tests (`BEGIN; ... ROLLBACK;`):**
  - Ordinary `authenticated` customer receives `0` rows from other users' `profiles`/`policies`/`payments` and `0` rows from `rag_documents`/`admin_audit_logs`.
  - Ordinary `authenticated` customer calling `admin_update_plan_metadata` or `admin_toggle_rag_document_active` fails with `42501`.
  - Customer cannot `INSERT`/`UPDATE`/`DELETE` `public.admin_users`.
  - Provisioned admin succeeds on `get_admin_session_status()` and scoped admin RPCs, writing 1 row to `admin_audit_logs`.
- **Frontend Verification:**
  - `npm run build` in `admin-web/` succeeds cleanly.
  - Signing in with a customer account is rejected immediately (`Access Denied`).
  - Zero occurrences of `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `sb_secret_` in `admin-web/`.

---

## 9. Risks & Unresolved Decisions

1. **Decision Required — Include or Defer `admin-web/`:** Confirm whether to proceed with **Task 5.4A** (implementing `admin-web/` + Migration `0007`) or defer it to keep focus on **Mission 5.5** (EAS `.apk` E2E verification & academic viva docs).
2. **Admin Account Provisioning:** At least one dedicated `auth.users` account must be explicitly inserted into `public.admin_users` via Supabase SQL Editor by the project owner to sign in to `admin-web/`.
3. **Mobile App Untouched:** Confirm `admin-web/` stays purely a local/academic web console (no Vercel/Netlify production deployment needed unless requested later).
