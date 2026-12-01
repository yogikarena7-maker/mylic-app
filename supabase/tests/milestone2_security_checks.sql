-- Milestone 2 SQL Security & Integrity Verification (Self-Rolling-Back Transaction)
-- Run in Supabase SQL Editor or via `supabase db query` after pushing migrations.
-- Leaves zero test rows behind due to ROLLBACK at the end.

BEGIN;

DO $$
DECLARE
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_pol_a uuid;
  v_pol_b uuid;
  v_paid_before integer;
  v_paid_after integer;
  v_dup boolean;
  v_err_caught boolean;
  v_plan_count integer;
  v_nom_sum integer;
BEGIN
  -- 1. Verify 8 plans exist (DB-02)
  SELECT COUNT(*) INTO v_plan_count FROM public.plans;
  IF v_plan_count <> 8 THEN
    RAISE EXCEPTION 'Expected 8 seeded plans, found %', v_plan_count;
  END IF;

  -- 2. Verify signup trigger resilience with metadata & empty metadata (DB-03)
  INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
  VALUES
    (v_user_a, 'sqltest.a@example.com', '{"full_name":"Test SQL Alpha"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_b, 'sqltest.b@example.com', NULL, 'authenticated', 'authenticated');

  IF (SELECT profile_badge_label FROM public.profiles WHERE id = v_user_b) <> 'Demo Profile' THEN
    RAISE EXCEPTION 'Profile badge label mismatch';
  END IF;

  IF (SELECT COUNT(*) FROM public.policies WHERE user_id = v_user_a) <> 3 THEN
    RAISE EXCEPTION 'Expected 3 auto-seeded policies for user A';
  END IF;

  SELECT SUM(share_percent) INTO v_nom_sum FROM public.nominees WHERE user_id = v_user_a;
  IF v_nom_sum <> 100 THEN
    RAISE EXCEPTION 'Expected 100%% total nominee share, got %', v_nom_sum;
  END IF;

  -- 3. Verify nominee >100% blocked (DB-09)
  v_err_caught := false;
  BEGIN
    INSERT INTO public.nominees (user_id, full_name, relationship, share_percent)
    VALUES (v_user_a, 'Overflow Nominee', 'Other', 5);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Nominee overflow >100%% was not rejected';
  END IF;

  -- 4. Verify record_verified_demo_payment validation & idempotency (DB-11)
  SELECT id, premiums_paid INTO v_pol_a, v_paid_before
  FROM public.policies WHERE user_id = v_user_a ORDER BY next_due_date ASC LIMIT 1;

  SELECT id INTO v_pol_b
  FROM public.policies WHERE user_id = v_user_b LIMIT 1;

  -- 4a. Wrong owner, missing amount, mismatch amount, bad currency, bad Razorpay sig must fail
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(v_user_a, v_pol_b, 'simulated_demo', 'sql-idem-own-01', 18450);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Wrong policy owner was not rejected';
  END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-0001', NULL);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Missing expected_amount for simulated_demo was not rejected';
  END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-badamt-01', 1);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Mismatched expected_amount was not rejected';
  END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-badcur-01',
      (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'USD', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Non-INR currency was not rejected';
  END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'razorpay_test', 'sql-idem-badsig-01',
      (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', 'order_badsig_01', false
    );
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Unverified Razorpay signature was not rejected';
  END IF;

  -- 4b. Valid simulated_demo payment succeeds
  SELECT is_duplicate, premiums_paid INTO v_dup, v_paid_after
  FROM public.record_verified_demo_payment(
    v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-valid-001',
    (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', NULL, false
  );
  IF v_dup IS NOT FALSE OR v_paid_after <> v_paid_before + 1 THEN
    RAISE EXCEPTION 'Valid simulated_demo payment failed';
  END IF;

  -- 4c. Matching duplicate replay returns is_duplicate = true without double-incrementing
  SELECT is_duplicate, premiums_paid INTO v_dup, v_paid_after
  FROM public.record_verified_demo_payment(
    v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-valid-001',
    (SELECT premium_amount FROM public.policies WHERE id = v_pol_a), 'INR', NULL, false
  );
  IF v_dup IS NOT TRUE OR v_paid_after <> v_paid_before + 1 THEN
    RAISE EXCEPTION 'Duplicate replay double-incremented or failed';
  END IF;

  -- 4d. Reusing same key with different amount or mode must fail
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.record_verified_demo_payment(
      v_user_a, v_pol_a, 'simulated_demo', 'sql-idem-valid-001', 999, 'INR', NULL, false
    );
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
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
    v_err_caught := true;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Idempotency reuse with different mode/order_id was not rejected';
  END IF;

  -- 5. Verify ON DELETE RESTRICT on policies & profiles with payments (DB-10)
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

  -- 6. Verify DB-12 seed repeatability preserves verified plans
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
  SET name = EXCLUDED.name, demo_rate = EXCLUDED.demo_rate
  WHERE public.plans.last_verified_at IS NULL AND public.plans.source_url IS NULL;

  IF (SELECT name FROM public.plans WHERE id = 'umang') = 'OVERWRITE_TEST' THEN
    RAISE EXCEPTION 'Verified plan row was overwritten by seed guard';
  END IF;

  RAISE NOTICE 'ALL SQL SECURITY CHECKS PASSED SUCCESSFULLY';
END;
$$;

ROLLBACK;
