# MyLIC — Mission 5.4C Initial Admin Monitoring Dashboard Report

**Date:** 2026-12-04  
**Routes Implemented:** `/overview`, `/customers-policies`, `/payments`

---

## 1. Pages & Live Data Bindings

1. **Overview (`admin-web/src/pages/OverviewPage.jsx`):**
   - Invokes `supabase.rpc("admin_get_overview_metrics")` (no hardcoded demonstration stats).
   - Displays 6 KPI cards: Total Synthetic Customers, Total Synthetic Policies, Simulated Payments (INR), Simulated Transactions, Active RAG Documents (`active / total`), and Total RAG Chunks.
   - Includes manual Refresh + loading/error states.
2. **Customers & Policies (`admin-web/src/pages/CustomersPoliciesPage.jsx`):**
   - Strictly read-only queries on `public.profiles` (`demo_customer_code`, `profile_badge_label`, `preferred_language`, `reminders_enabled`, `created_at`) and `public.policies` (`synthetic_policy_no`, `plan_id`, `plan_name`, `status`, `premium_amount`, `payment_mode`, `premiums_paid`, `total_premiums`, `next_due_date`).
   - Zero emails, passwords, or unnecessary personal fields queried or rendered.
   - Includes instant text search and policy status filter pills (`All`, `Due soon`, `In force`, `Paid up`).
3. **Payments (`admin-web/src/pages/PaymentsPage.jsx`):**
   - Strictly read-only query on `public.payments` (`reference_id`, `mode`, `status`, `amount`, `currency`, `paid_at`) joined cleanly in memory with `synthetic_policy_no` and `plan_name`.
   - Displays prominent banner: *"Simulated Demo Payments Only — Read-Only Academic Ledger."*
   - Zero edit, delete, refund, or override actions provided.
4. **Navigation (`AdminSidebar.jsx` & `AdminHeader.jsx`):**
   - Desktop persistent sidebar + responsive mobile drawer with **Overview**, **Customers & Policies**, **Payments**, and **Logout** (Plans, RAG Management, and Audit Logs reserved for Task 5.4D).
