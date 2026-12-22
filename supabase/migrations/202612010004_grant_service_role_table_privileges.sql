-- Migration 4: Grant Minimum Required Table Privileges to service_role
-- Forward-only migration: does not alter existing migrations or weaken client/payment protections.
-- Preserves public.record_verified_demo_payment(...) (SECURITY DEFINER) as the sole payment-write path.

-- 1. Ensure service_role has schema usage
GRANT USAGE ON SCHEMA public TO service_role;

-- 2. Trusted server/test inspection & ON DELETE RESTRICT verification
--    (PostgreSQL DELETE with a WHERE filter requires both SELECT and DELETE)
GRANT SELECT, DELETE ON public.policies TO service_role;
GRANT SELECT, DELETE ON public.profiles TO service_role;

-- 3. Read-only access to payments for trusted server/reporting use
--    (Intentionally NO INSERT, UPDATE, or DELETE on public.payments)
GRANT SELECT ON public.payments TO service_role;

-- 4. Read-only access to plans and nominees for trusted server-side lookups/diagnostics
GRANT SELECT ON public.plans TO service_role;
GRANT SELECT ON public.nominees TO service_role;
