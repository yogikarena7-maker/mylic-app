-- Verification SQL Checks for Proposed Migration 0006 (`create_synthetic_demo_policy`)
-- Run inside an explicit ROLLBACK transaction after Migration 0006 is applied.
-- Never modifies permanent data.

BEGIN;

DO $$
DECLARE
  v_user_a uuid := 'aaaaaaaa-0006-4000-8000-000000000001';
  v_user_b uuid := 'bbbbbbbb-0006-4000-8000-000000000002';
  v_pol_id uuid;
  v_pol_count_b integer;
  v_err_caught boolean;
  v_sqlstate text;
BEGIN
  -- 1. Ensure PUBLIC and anon CANNOT execute create_synthetic_demo_policy
  IF has_function_privilege('anon', 'public.create_synthetic_demo_policy(text, numeric, text, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY FAILURE: anon must not have EXECUTE on create_synthetic_demo_policy';
  END IF;

  -- Check pg_proc ACL directly for PUBLIC (grantee = 0::oid)
  IF EXISTS (
    SELECT 1
    FROM pg_proc p, aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname = 'create_synthetic_demo_policy'
      AND a.grantee = 0::oid
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'SECURITY FAILURE: PUBLIC must not have EXECUTE on create_synthetic_demo_policy';
  END IF;

  -- 2. Ensure authenticated still has ZERO direct INSERT/UPDATE/DELETE privileges on public.policies
  IF has_table_privilege('authenticated', 'public.policies', 'INSERT')
     OR has_table_privilege('authenticated', 'public.policies', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.policies', 'DELETE') THEN
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated must remain SELECT-only on public.policies';
  END IF;

  -- 3. Seed ephemeral test auth.users rows inside rolled-back txn
  INSERT INTO auth.users (id, email)
  VALUES
    (v_user_a, 'm53-test-a@mylic-academic.dev'),
    (v_user_b, 'm53-test-b@mylic-academic.dev')
  ON CONFLICT (id) DO NOTHING;

  -- 4. Unauthenticated caller (auth.uid() IS NULL) must fail with 42501
  PERFORM set_config('request.jwt.claims', '{}', true);
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('anand', 1000000, 'Yearly', 30);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN
      v_err_caught := true;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Unauthenticated RPC call was not rejected with 42501';
  END IF;

  -- 5. Authenticated User A creates a synthetic policy via RPC (role = authenticated)
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );

  EXECUTE 'SET LOCAL ROLE authenticated';

  SELECT c.id INTO v_pol_id
  FROM public.create_synthetic_demo_policy('anand', 1000000, 'Quarterly', 32) c;

  IF v_pol_id IS NULL THEN
    RAISE EXCEPTION 'create_synthetic_demo_policy did not return a policy id';
  END IF;

  -- Confirm User A cannot directly INSERT into public.policies
  v_err_caught := false;
  BEGIN
    INSERT INTO public.policies (
      user_id, plan_id, plan_name, synthetic_policy_no,
      sum_assured, premium_amount, currency, payment_mode, next_due_date,
      premiums_paid, total_premiums, status, is_demo_data
    ) VALUES (
      v_user_a, 'anand', 'Spoof', 'FAKE-01', 1000000, 1, 'INR', 'Yearly', CURRENT_DATE, 0, 20, 'In force', true
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN
      v_err_caught := true;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Direct authenticated INSERT into public.policies succeeded unexpectedly';
  END IF;

  -- Confirm invalid plan_id, sum_assured, mode, entry_age fail with 22023
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('nonexistent-plan', 1000000, 'Yearly', 30);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '22023' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Invalid plan_id was not rejected'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('anand', 50, 'Yearly', 30);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '22023' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Out-of-range sum_assured was not rejected'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('anand', 1000000, 'Weekly', 30);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '22023' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Invalid payment_mode was not rejected'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('anand', 25000000, 'Yearly', 30);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '22023' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Excess sum_assured (>20M) was not rejected'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('anand', 1000000, 'Yearly', 17);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '22023' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Under-minimum entry_age (17) was not rejected'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.create_synthetic_demo_policy('anand', 1000000, 'Yearly', 56);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '22023' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Over-maximum entry_age (56) was not rejected'; END IF;

  -- 6. Cross-user isolation: User B cannot see User A's new policy
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text,
    true
  );
  SELECT COUNT(*) INTO v_pol_count_b FROM public.policies WHERE id = v_pol_id;
  IF v_pol_count_b <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: User B can see User A newly added policy';
  END IF;

  -- 7. Quota limit: User A already has 3 seeded + 1 created = 4 policies; adding 7 more hits max 10 (23514)
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );
  v_err_caught := false;
  BEGIN
    FOR i IN 1..8 LOOP
      PERFORM * FROM public.create_synthetic_demo_policy('umang', 500000, 'Yearly', 30);
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '23514' THEN
      v_err_caught := true;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Per-user synthetic policy quota (10) was not enforced';
  END IF;

  RESET ROLE;
  RAISE NOTICE 'ALL MIGRATION 0006 SECURITY & QUOTA CHECKS PASSED (ROLLING BACK)';
END;
$$;

ROLLBACK;
