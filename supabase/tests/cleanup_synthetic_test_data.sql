-- Temporary Administrator-Only Cleanup Script for Synthetic Milestone 2 Test Data
-- Run ONLY by a privileged database administrator (e.g., Supabase SQL Editor / postgres role).
-- Ordinary application roles (anon, authenticated) have no access to this script or auth.users.
--
-- Purpose:
--   Because service_role intentionally has NO DELETE privilege on public.payments
--   and payments uses ON DELETE RESTRICT, synthetic test users that recorded demo
--   payments during DB-05 / DB-10 / DB-11 cannot be deleted via auth.admin.deleteUser()
--   until their synthetic test payment rows are removed here.

BEGIN;

-- 1. Remove ONLY synthetic demo payment rows belonging strictly to Milestone 2 test emails
DELETE FROM public.payments p
USING auth.users u
WHERE p.user_id = u.id
  AND p.is_demo_data = true
  AND u.email ~ '^mylic\.test\.(a|b)\.[0-9]+@mylic-academic\.dev$';

-- 2. Remove ONLY matching Milestone 2 synthetic test users (cascades to profiles, policies, nominees)
DELETE FROM auth.users
WHERE email ~ '^mylic\.test\.(a|b)\.[0-9]+@mylic-academic\.dev$';

COMMIT;
