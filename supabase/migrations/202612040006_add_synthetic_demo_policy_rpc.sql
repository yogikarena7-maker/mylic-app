-- Migration 6 (PROPOSED — DO NOT APPLY WITHOUT EXPLICIT APPROVAL):
-- Narrowly scoped SECURITY DEFINER RPC for adding a synthetic demo policy (`FR-017`).
-- Preserves `public.policies` as strictly SELECT-only for `authenticated` clients.

CREATE OR REPLACE FUNCTION public.create_synthetic_demo_policy(
  p_plan_id text,
  p_sum_assured numeric,
  p_payment_mode text DEFAULT 'Yearly',
  p_entry_age integer DEFAULT 30
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  plan_id text,
  plan_name text,
  synthetic_policy_no text,
  sum_assured numeric,
  premium_amount numeric,
  currency text,
  payment_mode text,
  next_due_date date,
  premiums_paid integer,
  total_premiums integer,
  status text,
  is_demo_data boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_profile_id uuid;
  v_plan public.plans%ROWTYPE;
  v_norm_plan_id text;
  v_norm_mode text;
  v_age integer;
  v_sum_assured numeric(14, 2);
  v_effective_rate numeric;
  v_divisor integer;
  v_total_premiums integer;
  v_annual_premium numeric;
  v_premium_amount numeric(12, 2);
  v_policy_count integer;
  v_policy_no text;
  v_created public.policies%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated user session is required'
      USING ERRCODE = '42501';
  END IF;

  -- Lock caller's profile row to serialize concurrent synthetic policy additions
  SELECT pr.id
  INTO v_profile_id
  FROM public.profiles pr
  WHERE pr.id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Authenticated customer profile not found'
      USING ERRCODE = '23503';
  END IF;

  SELECT COUNT(*)
  INTO v_policy_count
  FROM public.policies pol
  WHERE pol.user_id = v_user_id;

  IF v_policy_count >= 10 THEN
    RAISE EXCEPTION 'Maximum synthetic policy limit (10) reached for this demo account'
      USING ERRCODE = '23514';
  END IF;

  v_norm_plan_id := NULLIF(trim(COALESCE(p_plan_id, '')), '');
  IF v_norm_plan_id IS NULL THEN
    RAISE EXCEPTION 'Valid sample plan ID is required'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_plan
  FROM public.plans pl
  WHERE pl.id = v_norm_plan_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected sample plan does not exist: %', v_norm_plan_id
      USING ERRCODE = '22023';
  END IF;

  IF p_sum_assured IS NULL OR p_sum_assured < 100000 OR p_sum_assured > 20000000 THEN
    RAISE EXCEPTION 'sum_assured must be between 100000 and 20000000 INR'
      USING ERRCODE = '22023';
  END IF;
  v_sum_assured := round(p_sum_assured, 2);

  v_norm_mode := COALESCE(NULLIF(trim(p_payment_mode), ''), 'Yearly');
  IF v_norm_mode NOT IN ('Yearly', 'Half-Yearly', 'Quarterly', 'Monthly') THEN
    RAISE EXCEPTION 'Unsupported payment_mode: %', v_norm_mode
      USING ERRCODE = '22023';
  END IF;

  v_age := COALESCE(p_entry_age, 30);
  IF v_age < 18 OR v_age > 55 THEN
    RAISE EXCEPTION 'entry_age must be between 18 and 55'
      USING ERRCODE = '22023';
  END IF;

  -- Server-authoritative synthetic premium calculation (matches PlanDetailSheet preview)
  v_effective_rate := CASE
    WHEN COALESCE(v_plan.demo_rate, 0) > 0 THEN v_plan.demo_rate
    ELSE 48
  END;

  v_annual_premium := (v_sum_assured / 1000.0) * v_effective_rate * (1 + (v_age - 25) * 0.035);

  v_divisor := CASE v_norm_mode
    WHEN 'Monthly' THEN 12
    WHEN 'Quarterly' THEN 4
    WHEN 'Half-Yearly' THEN 2
    ELSE 1
  END;

  v_total_premiums := 20 * v_divisor;
  v_premium_amount := GREATEST(round(v_annual_premium / v_divisor), 100)::numeric(12, 2);

  v_policy_no := 'DEMO-' ||
    upper(substr(COALESCE(NULLIF(regexp_replace(v_plan.id, '[^a-zA-Z0-9]', '', 'g'), ''), 'PL'), 1, 3)) ||
    '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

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
  VALUES (
    v_user_id,
    v_plan.id,
    v_plan.name,
    v_policy_no,
    v_sum_assured,
    v_premium_amount,
    'INR',
    v_norm_mode,
    (CURRENT_DATE + INTERVAL '14 days')::date,
    0,
    v_total_premiums,
    'Due soon',
    true
  )
  RETURNING * INTO v_created;

  RETURN QUERY
  SELECT
    v_created.id,
    v_created.user_id,
    v_created.plan_id,
    v_created.plan_name,
    v_created.synthetic_policy_no,
    v_created.sum_assured,
    v_created.premium_amount,
    v_created.currency,
    v_created.payment_mode,
    v_created.next_due_date,
    v_created.premiums_paid,
    v_created.total_premiums,
    v_created.status,
    v_created.is_demo_data;
END;
$$;

REVOKE ALL ON FUNCTION public.create_synthetic_demo_policy(
  text, numeric, text, integer
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_synthetic_demo_policy(
  text, numeric, text, integer
) TO authenticated;
