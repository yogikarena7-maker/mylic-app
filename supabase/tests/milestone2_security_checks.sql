-- Milestone 2 Database-Integrity, Trigger, Payment-Function & Seed Verification
--
-- IMPORTANT SCOPE NOTE:
--   * This script runs as an administrative SQL session inside a single transaction
--     (BEGIN ... ROLLBACK), so ALL test rows and temporary plan updates are rolled back.
--   * It verifies database integrity, constraints, signup trigger (DB-04), nominee limit
--     trigger (DB-09), payment RPC validation/retention (DB-10), payment idempotency (DB-11),
--     and a reproduced copy of the 202612010002_seed_plans.sql upsert guard (DB-12).
--   * Running SQL as an administrator/postgres role does NOT verify ordinary `anon` or
--     `authenticated` client RLS enforcement. Client RLS (DB-01..DB-09) MUST be verified
--     separately using real JWTs via `node scripts/test-milestone2-rls.mjs`.
--   * DB-12 here tests a reproduced copy of the seed upsert guard, not a direct re-execution
--     of the deployed migration file itself.

BEGIN;

DO $$
DECLARE
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_user_c uuid := gen_random_uuid();
  v_pol_a uuid;
  v_pol_b uuid;
  v_paid_before integer;
  v_paid_after integer;
  v_dup boolean;
  v_err_caught boolean;
  v_sqlstate text;
  v_errmsg text;
  v_plan_count integer;
  v_prof_count integer;
  v_full_name text;
  v_badge text;
  v_code text;
  v_pol_count integer;
  v_nom_count integer;
  v_nom_sum integer;
BEGIN
  -- 0. Verify deployed payment function exists with exact 8-arg signature
  IF to_regprocedure(
    'public.record_verified_demo_payment(uuid, uuid, text, text, numeric, text, text, boolean)'
  ) IS NULL THEN
    RAISE EXCEPTION 'Missing or mismatched signature for public.record_verified_demo_payment';
  END IF;

  -- 1. Verify 8 prototype sample plans exist (integrity pre-check)
  SELECT COUNT(*) INTO v_plan_count FROM public.plans;
  IF v_plan_count <> 8 THEN
    RAISE EXCEPTION 'Expected 8 seeded plans, found %', v_plan_count;
  END IF;

  -- 2. Verify signup trigger resilience for explicit metadata, NULL metadata, and <2-char fallback (DB-04)
  INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
  VALUES
    (v_user_a, 'sqltest.a@mylic-academic.dev', '{"full_name":"Test SQL Alpha"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_b, 'sqltest.b@mylic-academic.dev', NULL, 'authenticated', 'authenticated'),
    (v_user_c, 'a@mylic-academic.dev', '{"full_name":"   "}'::jsonb, 'authenticated', 'authenticated');

  -- Validate User A profile, 3 policies, and 2 nominees = 100%
  SELECT COUNT(*), MAX(full_name), MAX(profile_badge_label), MAX(demo_customer_code)
  INTO v_prof_count, v_full_name, v_badge, v_code
  FROM public.profiles
  WHERE id = v_user_a;

  IF v_prof_count <> 1
     OR v_full_name IS DISTINCT FROM 'Test SQL Alpha'
     OR v_badge IS DISTINCT FROM 'Demo Profile'
     OR v_code IS NULL OR v_code NOT LIKE 'DEMO-%' THEN
    RAISE EXCEPTION 'User A profile invalid (count=%, name=%, badge=%, code=%)',
      v_prof_count, v_full_name, v_badge, v_code;
  END IF;

  SELECT COUNT(*) INTO v_pol_count FROM public.policies WHERE user_id = v_user_a;
  IF v_pol_count <> 3 THEN
    RAISE EXCEPTION 'Expected 3 auto-seeded policies for User A, found %', v_pol_count;
  END IF;

  SELECT COUNT(*), COALESCE(SUM(share_percent), 0)
  INTO v_nom_count, v_nom_sum
  FROM public.nominees
  WHERE user_id = v_user_a;

  IF v_nom_count <> 2 OR v_nom_sum IS DISTINCT FROM 100 THEN
    RAISE EXCEPTION 'Expected 2 nominees totalling 100%% for User A, got count=%, sum=%', v_nom_count, v_nom_sum;
  END IF;

  -- Validate User B (NULL metadata -> email local-part fallback 'sqltest.b')
  SELECT COUNT(*), MAX(full_name), MAX(profile_badge_label), MAX(demo_customer_code)
  INTO v_prof_count, v_full_name, v_badge, v_code
  FROM public.profiles
  WHERE id = v_user_b;

  IF v_prof_count <> 1
     OR v_full_name IS DISTINCT FROM 'sqltest.b'
     OR v_badge IS DISTINCT FROM 'Demo Profile'
     OR v_code IS NULL OR v_code NOT LIKE 'DEMO-%' THEN
    RAISE EXCEPTION 'User B fallback profile invalid (count=%, name=%, badge=%, code=%)',
      v_prof_count, v_full_name, v_badge, v_code;
  END IF;

  SELECT COUNT(*) INTO v_pol_count FROM public.policies WHERE user_id = v_user_b;
  IF v_pol_count <> 3 THEN
    RAISE EXCEPTION 'Expected 3 auto-seeded policies for User B, found %', v_pol_count;
  END IF;

  SELECT COUNT(*), COALESCE(SUM(share_percent), 0)
  INTO v_nom_count, v_nom_sum
  FROM public.nominees
  WHERE user_id = v_user_b;

  IF v_nom_count <> 2 OR v_nom_sum IS DISTINCT FROM 100 THEN
    RAISE EXCEPTION 'Expected 2 nominees totalling 100%% for User B, got count=%, sum=%', v_nom_count, v_nom_sum;
  END IF;

  -- Validate User C (whitespace metadata + 1-char email prefix -> 'Demo Customer' ultimate fallback)
  SELECT COUNT(*), MAX(full_name), MAX(profile_badge_label)
  INTO v_prof_count, v_full_name, v_badge
  FROM public.profiles
  WHERE id = v_user_c;

  IF v_prof_count <> 1
     OR v_full_name IS DISTINCT FROM 'Demo Customer'
     OR v_badge IS DISTINCT FROM 'Demo Profile' THEN
    RAISE EXCEPTION 'User C ultimate fallback invalid (count=%, name=%, badge=%)',
      v_prof_count, v_full_name, v_badge;
  END IF;

  -- 3. Verify nominee >100% trigger rejection with exact SQLSTATE 23514 (DB-09)
  v_err_caught := false;
  BEGIN
    INSERT INTO public.nominees (user_id, full_name, relationship, share_percent)
    VALUES (v_user_a, 'Overflow Nominee', 'Other', 5);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '23514' AND v_errmsg ILIKE '%cannot exceed 100%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on nominee overflow: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Nominee overflow >100%% was not rejected';
  END IF;

  -- 4. Verify record_verified_demo_payment validation & idempotency
  SELECT id, premiums_paid INTO v_pol_a, v_paid_before
  FROM public.policies WHERE user_id = v_user_a ORDER BY next_due_date ASC LIMIT 1;

  SELECT id INTO v_pol_b
  FROM public.policies WHERE user_id = v_user_b LIMIT 1;

  -- 4a. DB-10: wrong owner (42501)
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_b, 'simulated_demo', 'sql-idem-own-01', 18450, 'INR', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '42501' AND v_errmsg ILIKE '%not owned by authenticated user%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on wrong owner: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Wrong policy owner was not rejected';
  END IF;

  -- 4b. DB-10: missing expected_amount for simulated_demo (22023)
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-0001', NULL, 'INR', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '22023' AND v_errmsg ILIKE '%expected_amount is required%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on missing amount: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Missing expected_amount for simulated_demo was not rejected';
  END IF;

  -- 4c. DB-10: mismatched expected_amount (22023)
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-badamt-01', 1, 'INR', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '22023' AND v_errmsg ILIKE '%amount mismatch%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on amount mismatch: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Mismatched expected_amount was not rejected';
  END IF;

  -- 4d. DB-10: non-INR currency (22023)
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-badcur-01',
      (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'USD', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '22023' AND v_errmsg ILIKE '%Unsupported currency%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on currency check: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Non-INR currency was not rejected';
  END IF;

  -- 4e. DB-10: unverified Razorpay signature (42501)
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'razorpay_test', 'sql-idem-badsig-01',
      (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', 'order_badsig_01', false
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '42501' AND v_errmsg ILIKE '%signature verification failed%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on signature check: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Unverified Razorpay signature was not rejected';
  END IF;

  -- 4f. Valid simulated_demo payment succeeds
  SELECT is_duplicate, premiums_paid INTO v_dup, v_paid_after
  FROM public.record_verified_demo_payment(
    v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-valid-001',
    (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', NULL, false
  );
  IF v_dup IS DISTINCT FROM false OR v_paid_after IS DISTINCT FROM (v_paid_before + 1) THEN
    RAISE EXCEPTION 'Valid simulated_demo payment failed';
  END IF;

  -- 4g. DB-11: Matching duplicate replay returns is_duplicate = true without double-incrementing
  SELECT is_duplicate, premiums_paid INTO v_dup, v_paid_after
  FROM public.record_verified_demo_payment(
    v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-valid-001',
    (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', NULL, false
  );
  IF v_dup IS DISTINCT FROM true OR v_paid_after IS DISTINCT FROM (v_paid_before + 1) THEN
    RAISE EXCEPTION 'Duplicate replay double-incremented or failed';
  END IF;

  -- 4h. DB-11: Reusing same key with different amount (22023) or different mode/order_id (23505)
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-valid-001', 999, 'INR', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '22023' AND v_errmsg ILIKE '%amount mismatch%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on reuse diff amount: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Idempotency reuse with different amount was not rejected';
  END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'razorpay_test', 'sql-idem-valid-001',
      (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', 'order_diff_01', true
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_errmsg = MESSAGE_TEXT;
    IF v_sqlstate = '23505' AND v_errmsg ILIKE '%different request details%' THEN
      v_err_caught := true;
    ELSE
      RAISE EXCEPTION 'Unexpected error on reuse diff mode: [%] %', v_sqlstate, v_errmsg;
    END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Idempotency reuse with different mode/order_id was not rejected';
  END IF;

  -- 5. DB-10: Verify ON DELETE RESTRICT (23503) on policies & profiles with payments
  v_err_caught := false;
  BEGIN
    DELETE FROM public.policies WHERE id = v_pol_a;
  EXCEPTION WHEN foreign_key_violation THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'ON DELETE RESTRICT did not block policy deletion';
  END IF;

  v_err_caught := false;
  BEGIN
    DELETE FROM public.profiles WHERE id = v_user_a;
  EXCEPTION WHEN foreign_key_violation THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'ON DELETE RESTRICT did not block profile deletion';
  END IF;

  -- 6. DB-12: Tests a reproduced copy of 202612010002_seed_plans.sql's upsert guard
  -- (not a direct rerun of the migration file). Rolled back at end.
  UPDATE public.plans
  SET source_url = 'https://licindia.in/example-verified-test', last_verified_at = CURRENT_DATE
  WHERE id = 'umang';

  INSERT INTO public.plans (
    id, plan_number, name, category, tag, summary, color_gradient, icon_name,
    demo_rate, min_age, max_age, term_label, perks, is_popular, sort_order,
    is_demo_sample, verification_status, source_url, last_verified_at
  )
  VALUES (
    'umang', '945', 'OVERWRITE_TEST', 'Whole Life', 'Test', 'Should not overwrite',
    'from-lic-700 to-lic-600', 'infinity', 999, '90 days', '55 yrs', 'Till age 100',
    '[]'::jsonb, true, 1, true, 'Prototype Sample — Unverified', NULL, NULL
  )
  ON CONFLICT (id) DO UPDATE
  SET
    plan_number = EXCLUDED.plan_number,
    name = EXCLUDED.name,
    category = EXCLUDED.category,
    tag = EXCLUDED.tag,
    summary = EXCLUDED.summary,
    color_gradient = EXCLUDED.color_gradient,
    icon_name = EXCLUDED.icon_name,
    demo_rate = EXCLUDED.demo_rate,
    min_age = EXCLUDED.min_age,
    max_age = EXCLUDED.max_age,
    term_label = EXCLUDED.term_label,
    perks = EXCLUDED.perks,
    is_popular = EXCLUDED.is_popular,
    sort_order = EXCLUDED.sort_order,
    is_demo_sample = EXCLUDED.is_demo_sample,
    verification_status = EXCLUDED.verification_status
  WHERE public.plans.last_verified_at IS NULL
    AND public.plans.source_url IS NULL;

  IF (SELECT name FROM public.plans WHERE id = 'umang') = 'OVERWRITE_TEST' THEN
    RAISE EXCEPTION 'Verified plan row was overwritten by seed guard';
  END IF;

  RAISE NOTICE 'ALL SQL INTEGRITY, PAYMENT, AND SEED-GUARD CHECKS PASSED (ROLLING BACK)';
END;
$$;

ROLLBACK;
