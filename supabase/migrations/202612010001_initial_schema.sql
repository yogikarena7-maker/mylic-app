-- Migration 1: Initial MyLIC Schema, Constraints, Indexes, Triggers & Tightened RLS
-- Academic prototype only. Synthetic demo data; no live LIC integration.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Shared updated_at helper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Prototype Sample Plans Catalogue (read-only to authenticated clients)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id text PRIMARY KEY,
  plan_number text NOT NULL,
  name text NOT NULL,
  category text NOT NULL CHECK (
    category IN ('Endowment', 'Whole Life', 'Term', 'Child', 'Pension', 'ULIP')
  ),
  tag text NOT NULL,
  summary text NOT NULL,
  color_gradient text NOT NULL,
  icon_name text NOT NULL,
  demo_rate numeric(10, 2) NOT NULL DEFAULT 0 CHECK (demo_rate >= 0),
  min_age text NOT NULL,
  max_age text NOT NULL,
  term_label text NOT NULL,
  perks jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_popular boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  is_demo_sample boolean NOT NULL DEFAULT true CHECK (is_demo_sample = true),
  verification_status text NOT NULL DEFAULT 'Prototype Sample — Unverified',
  source_url text,
  last_verified_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plans_category_sort
  ON public.plans (category, sort_order);

DROP TRIGGER IF EXISTS trg_plans_updated_at ON public.plans;
CREATE TRIGGER trg_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. User Profiles (synthetic customer metadata)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  demo_customer_code text NOT NULL UNIQUE,
  profile_badge_label text NOT NULL DEFAULT 'Demo Profile' CHECK (
    profile_badge_label = 'Demo Profile'
  ),
  preferred_language text NOT NULL DEFAULT 'en' CHECK (
    preferred_language IN ('en', 'hi')
  ),
  reminders_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Synthetic Demo Policies (payment-sensitive columns locked from clients)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id text REFERENCES public.plans(id) ON DELETE SET NULL,
  plan_name text NOT NULL,
  synthetic_policy_no text NOT NULL,
  sum_assured numeric(14, 2) NOT NULL CHECK (sum_assured > 0),
  premium_amount numeric(12, 2) NOT NULL CHECK (premium_amount > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  payment_mode text NOT NULL CHECK (
    payment_mode IN ('Yearly', 'Monthly', 'Half-Yearly', 'Quarterly')
  ),
  next_due_date date NOT NULL,
  premiums_paid integer NOT NULL DEFAULT 0 CHECK (premiums_paid >= 0),
  total_premiums integer NOT NULL CHECK (
    total_premiums > 0 AND premiums_paid <= total_premiums
  ),
  status text NOT NULL DEFAULT 'In force' CHECK (
    status IN ('Due soon', 'In force', 'Paid up')
  ),
  is_demo_data boolean NOT NULL DEFAULT true CHECK (is_demo_data = true),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, synthetic_policy_no)
);

CREATE INDEX IF NOT EXISTS idx_policies_user_due
  ON public.policies (user_id, next_due_date);

DROP TRIGGER IF EXISTS trg_policies_updated_at ON public.policies;
CREATE TRIGGER trg_policies_updated_at
  BEFORE UPDATE ON public.policies
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Synthetic Nominees (concurrency-safe <= 100% total share per user)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.nominees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 100),
  relationship text NOT NULL CHECK (
    relationship IN ('Spouse', 'Child', 'Parent', 'Sibling', 'Other')
  ),
  share_percent integer NOT NULL CHECK (share_percent BETWEEN 1 AND 100),
  is_demo_data boolean NOT NULL DEFAULT true CHECK (is_demo_data = true),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nominees_user_id
  ON public.nominees (user_id);

DROP TRIGGER IF EXISTS trg_nominees_updated_at ON public.nominees;
CREATE TRIGGER trg_nominees_updated_at
  BEFORE UPDATE ON public.nominees
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_nominee_share_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_other_total integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Cannot reassign nominee ownership'
      USING ERRCODE = '42501';
  END IF;

  -- Serialize concurrent nominee inserts/updates per user on parent profile row
  PERFORM 1
  FROM public.profiles
  WHERE id = NEW.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Associated profile not found for nominee'
      USING ERRCODE = '23503';
  END IF;

  SELECT COALESCE(SUM(share_percent), 0)
  INTO v_other_total
  FROM public.nominees
  WHERE user_id = NEW.user_id
    AND (TG_OP = 'INSERT' OR id <> OLD.id);

  IF v_other_total + NEW.share_percent > 100 THEN
    RAISE EXCEPTION 'Total nominee share cannot exceed 100%% (existing: %, requested: %)',
      v_other_total, NEW.share_percent
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_nominee_share_limit() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_nominees_share_limit ON public.nominees;
CREATE TRIGGER trg_nominees_share_limit
  BEFORE INSERT OR UPDATE ON public.nominees
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_nominee_share_limit();

-- ---------------------------------------------------------------------------
-- 6. Immutable Demo/Test Payments Ledger (ON DELETE RESTRICT retention)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL REFERENCES public.policies(id) ON DELETE RESTRICT,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  mode text NOT NULL CHECK (mode IN ('simulated_demo', 'razorpay_test')),
  order_id text UNIQUE,
  idempotency_key text NOT NULL UNIQUE,
  reference_id text NOT NULL UNIQUE,
  status text NOT NULL CHECK (
    status IN ('simulated_success', 'test_verified', 'failed')
  ),
  is_demo_data boolean NOT NULL DEFAULT true CHECK (is_demo_data = true),
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_user_paid_at
  ON public.payments (user_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_policy_id
  ON public.payments (policy_id);

-- ---------------------------------------------------------------------------
-- 7. Tightened Row Level Security & Explicit SQL Privilege Grants
-- ---------------------------------------------------------------------------
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nominees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Baseline revoke on all tables for PUBLIC, anon & authenticated
REVOKE ALL ON public.plans FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.policies FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.nominees FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.payments FROM PUBLIC, anon, authenticated;

-- plans: authenticated read-only
GRANT SELECT ON public.plans TO authenticated;
DROP POLICY IF EXISTS plans_select_authenticated ON public.plans;
CREATE POLICY plans_select_authenticated
  ON public.plans
  FOR SELECT
  TO authenticated
  USING (true);

-- profiles: owner read + restricted column update (no direct insert/delete)
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, preferred_language, reminders_enabled) ON public.profiles TO authenticated;
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- policies: owner read-only (no direct client insert/update/delete)
GRANT SELECT ON public.policies TO authenticated;
DROP POLICY IF EXISTS policies_select_own ON public.policies;
CREATE POLICY policies_select_own
  ON public.policies
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- nominees: owner CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nominees TO authenticated;
DROP POLICY IF EXISTS nominees_select_own ON public.nominees;
CREATE POLICY nominees_select_own
  ON public.nominees
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS nominees_insert_own ON public.nominees;
CREATE POLICY nominees_insert_own
  ON public.nominees
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS nominees_update_own ON public.nominees;
CREATE POLICY nominees_update_own
  ON public.nominees
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS nominees_delete_own ON public.nominees;
CREATE POLICY nominees_delete_own
  ON public.nominees
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- payments: owner read-only (server-only writes via record_verified_demo_payment)
GRANT SELECT ON public.payments TO authenticated;
DROP POLICY IF EXISTS payments_select_own ON public.payments;
CREATE POLICY payments_select_own
  ON public.payments
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
