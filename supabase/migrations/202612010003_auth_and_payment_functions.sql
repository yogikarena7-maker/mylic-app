-- Migration 3: Resilient Signup Auto-Seed Trigger & Server-Side Payment Function
-- Must run AFTER 202612010002_seed_plans.sql so seeded plans exist.

-- ---------------------------------------------------------------------------
-- 1. Resilient Signup Auto-Seed Trigger (1 Profile, 3 Synthetic Policies, 2 Nominees)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_raw_name text;
  v_email_prefix text;
  v_full_name text;
  v_code text;
  v_suffix text;
  v_nominee_count integer;
BEGIN
  v_raw_name := NULLIF(
    trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')),
    ''
  );
  v_email_prefix := NULLIF(
    trim(split_part(COALESCE(NEW.email, ''), '@', 1)),
    ''
  );
  v_full_name := left(COALESCE(v_raw_name, v_email_prefix, 'Demo Customer'), 120);

  IF char_length(v_full_name) < 2 THEN
    v_full_name := 'Demo Customer';
  END IF;

  v_suffix := upper(substr(replace(NEW.id::text, '-', ''), 1, 6));
  v_code := 'DEMO-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 8));

  INSERT INTO public.profiles (
    id,
    full_name,
    demo_customer_code,
    profile_badge_label,
    preferred_language,
    reminders_enabled
  )
  VALUES (
    NEW.id,
    v_full_name,
    v_code,
    'Demo Profile',
    'en',
    false
  )
  ON CONFLICT (id) DO NOTHING;

  -- Seed 3 synthetic demo policies referencing seeded sample plans (idempotent)
  INSERT INTO public.policies (
    user_id,
    plan_id,
    plan_name,
    synthetic_policy_no,
    sum_assured,
    premium_amount,
    currency,
    payment_mode,
    next_due_date,
    premiums_paid,
    total_premiums,
    status,
    is_demo_data
  )
  VALUES
    (
      NEW.id,
      'anand',
      'LIC''s New Jeevan Anand',
      'DEMO-AN-' || v_suffix || '-01',
      1000000,
      18450,
      'INR',
      'Yearly',
      (CURRENT_DATE + INTERVAL '12 days')::date,
      9,
      21,
      'Due soon',
      true
    ),
    (
      NEW.id,
      'umang',
      'LIC''s Jeevan Umang',
      'DEMO-UM-' || v_suffix || '-02',
      500000,
      2240,
      'INR',
      'Monthly',
      (CURRENT_DATE + INTERVAL '35 days')::date,
      46,
      180,
      'In force',
      true
    ),
    (
      NEW.id,
      'techterm',
      'LIC''s New Tech-Term',
      'DEMO-TT-' || v_suffix || '-03',
      6000000,
      9876,
      'INR',
      'Yearly',
      (CURRENT_DATE + INTERVAL '95 days')::date,
      3,
      30,
      'In force',
      true
    )
  ON CONFLICT (user_id, synthetic_policy_no) DO NOTHING;

  -- Seed 2 synthetic demo nominees totalling 100% (only if user currently has none)
  SELECT COUNT(*) INTO v_nominee_count
  FROM public.nominees
  WHERE user_id = NEW.id;

  IF v_nominee_count = 0 THEN
    INSERT INTO public.nominees (
      user_id,
      full_name,
      relationship,
      share_percent,
      is_demo_data
    )
    VALUES
      (NEW.id, 'Aarav Demo', 'Spouse', 60, true),
      (NEW.id, 'Diya Demo', 'Child', 40, true);
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Server-Only Verified Payment Processor (called strictly by `pay` Edge Function)
-- ---------------------------------------------------------------------------
-- Edge Function contract:
--   1. Derive p_user_id ONLY from verified supabase.auth.getUser(jwt) (never client body).
--   2. For mode = 'razorpay_test', verify HMAC-SHA256 signature + order_id + INR + amount before invoking.
CREATE OR REPLACE FUNCTION public.record_verified_demo_payment(
  p_user_id uuid,
  p_policy_id uuid,
  p_mode text,
  p_idempotency_key text,
  p_expected_amount numeric DEFAULT NULL,
  p_currency text DEFAULT 'INR',
  p_order_id text DEFAULT NULL,
  p_signature_verified boolean DEFAULT false
)
RETURNS TABLE (
  payment_id uuid,
  policy_id uuid,
  amount numeric,
  currency text,
  mode text,
  reference_id text,
  status text,
  premiums_paid integer,
  next_due_date date,
  is_duplicate boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_policy public.policies%ROWTYPE;
  v_existing public.payments%ROWTYPE;
  v_new_payment public.payments%ROWTYPE;
  v_next_due date;
  v_ref text;
  v_pay_status text;
  v_new_paid integer;
  v_new_pol_status text;
  v_norm_order_id text;
BEGIN
  IF p_user_id IS NULL OR p_policy_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated user_id and policy_id are required'
      USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NULL OR char_length(trim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'Valid idempotency_key is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_mode NOT IN ('simulated_demo', 'razorpay_test') THEN
    RAISE EXCEPTION 'Unsupported payment mode: %', p_mode
      USING ERRCODE = '22023';
  END IF;

  IF upper(COALESCE(p_currency, '')) <> 'INR' THEN
    RAISE EXCEPTION 'Unsupported currency: % (only INR allowed)', p_currency
      USING ERRCODE = '22023';
  END IF;

  IF p_expected_amount IS NULL OR p_expected_amount <= 0 THEN
    RAISE EXCEPTION 'expected_amount is required and must be positive for %', p_mode
      USING ERRCODE = '22023';
  END IF;

  v_norm_order_id := NULLIF(trim(COALESCE(p_order_id, '')), '');

  IF p_mode = 'razorpay_test' THEN
    IF v_norm_order_id IS NULL OR char_length(v_norm_order_id) < 4 THEN
      RAISE EXCEPTION 'order_id is required for razorpay_test'
        USING ERRCODE = '22023';
    END IF;
    IF p_signature_verified IS NOT TRUE THEN
      RAISE EXCEPTION 'Razorpay signature verification failed'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Lock target policy owned by verified user to serialize concurrent/duplicate attempts
  SELECT *
  INTO v_policy
  FROM public.policies
  WHERE id = p_policy_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Policy not found or not owned by authenticated user'
      USING ERRCODE = '42501';
  END IF;

  -- Server-authoritative amount check against DB policy premium (always enforced)
  IF p_expected_amount <> v_policy.premium_amount THEN
    RAISE EXCEPTION 'Payment amount mismatch (expected %, got %)',
      v_policy.premium_amount, p_expected_amount
      USING ERRCODE = '22023';
  END IF;

  -- Atomic idempotency check (inside policy row lock)
  SELECT *
  INTO v_existing
  FROM public.payments
  WHERE idempotency_key = trim(p_idempotency_key);

  IF FOUND THEN
    IF v_existing.user_id IS DISTINCT FROM p_user_id
       OR v_existing.policy_id IS DISTINCT FROM p_policy_id
       OR v_existing.mode IS DISTINCT FROM p_mode
       OR v_existing.amount IS DISTINCT FROM p_expected_amount
       OR v_existing.order_id IS DISTINCT FROM v_norm_order_id THEN
      RAISE EXCEPTION 'Idempotency key already used with different request details'
        USING ERRCODE = '23505';
    END IF;

    RETURN QUERY
    SELECT
      v_existing.id,
      v_existing.policy_id,
      v_existing.amount,
      v_existing.currency,
      v_existing.mode,
      v_existing.reference_id,
      v_existing.status,
      v_policy.premiums_paid,
      v_policy.next_due_date,
      true;
    RETURN;
  END IF;

  IF v_policy.premiums_paid >= v_policy.total_premiums THEN
    RAISE EXCEPTION 'Policy is already fully paid'
      USING ERRCODE = '23514';
  END IF;

  v_pay_status := CASE
    WHEN p_mode = 'razorpay_test' THEN 'test_verified'
    ELSE 'simulated_success'
  END;

  v_ref := CASE
    WHEN p_mode = 'razorpay_test' THEN 'RZP-TEST-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
    ELSE 'SIM-DEMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
  END;

  v_new_paid := v_policy.premiums_paid + 1;

  v_next_due := CASE v_policy.payment_mode
    WHEN 'Monthly' THEN (v_policy.next_due_date + INTERVAL '1 month')::date
    WHEN 'Quarterly' THEN (v_policy.next_due_date + INTERVAL '3 months')::date
    WHEN 'Half-Yearly' THEN (v_policy.next_due_date + INTERVAL '6 months')::date
    ELSE (v_policy.next_due_date + INTERVAL '1 year')::date
  END;

  v_new_pol_status := CASE
    WHEN v_new_paid >= v_policy.total_premiums THEN 'Paid up'
    ELSE 'In force'
  END;

  INSERT INTO public.payments (
    user_id,
    policy_id,
    amount,
    currency,
    mode,
    order_id,
    idempotency_key,
    reference_id,
    status,
    is_demo_data
  )
  VALUES (
    p_user_id,
    p_policy_id,
    v_policy.premium_amount,
    'INR',
    p_mode,
    v_norm_order_id,
    trim(p_idempotency_key),
    v_ref,
    v_pay_status,
    true
  )
  RETURNING * INTO v_new_payment;

  UPDATE public.policies
  SET
    premiums_paid = v_new_paid,
    next_due_date = v_next_due,
    status = v_new_pol_status
  WHERE id = v_policy.id;

  RETURN QUERY
  SELECT
    v_new_payment.id,
    v_new_payment.policy_id,
    v_new_payment.amount,
    v_new_payment.currency,
    v_new_payment.mode,
    v_new_payment.reference_id,
    v_new_payment.status,
    v_new_paid,
    v_next_due,
    false;
END;
$$;

REVOKE ALL ON FUNCTION public.record_verified_demo_payment(
  uuid, uuid, text, text, numeric, text, text, boolean
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_verified_demo_payment(
  uuid, uuid, text, text, numeric, text, text, boolean
) TO service_role;
