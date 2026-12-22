-- Migration 7 (PROPOSED — DO NOT APPLY WITHOUT EXPLICIT APPROVAL):
-- Mission 5.4A Admin RBAC, Audit Logs, Additive Admin Read RLS, and Scoped Admin RPCs.
--
-- Security & Compatibility Notes:
--   * Preserves ALL existing customer RLS policies in Migrations 0001–0006 untouched.
--   * Preserves `rag_documents` and `rag_chunks` with ZERO `authenticated` table privileges
--     and ZERO RLS policies (satisfying `milestone4_rag_security_checks.sql`); admin RAG stats
--     and document inventory are exposed strictly through `SECURITY DEFINER` RPCs gated by
--     `public.is_active_admin()`.
--   * Never trusts `user_metadata`, `profiles`, or client flags for administrator privileges.

-- ---------------------------------------------------------------------------
-- 1. Administrator Allowlist (Provisioned strictly by postgres / SQL Editor)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO service_role;

-- ---------------------------------------------------------------------------
-- 2. Server-Side Active Admin Authorization Helper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.admin_users au
      WHERE au.user_id = auth.uid()
        AND au.role = 'admin'
        AND au.is_active = true
    );
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Server-Verified Admin Session Status RPC
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_session_status()
RETURNS TABLE (
  user_id uuid,
  is_admin boolean,
  role text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_role text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, false, NULL::text;
    RETURN;
  END IF;

  SELECT au.role
  INTO v_role
  FROM public.admin_users au
  WHERE au.user_id = v_uid
    AND au.role = 'admin'
    AND au.is_active = true;

  IF FOUND THEN
    RETURN QUERY SELECT v_uid, true, v_role;
  ELSE
    RETURN QUERY SELECT v_uid, false, NULL::text;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_session_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_session_status() TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Append-Only Administrator Audit Logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES public.admin_users(user_id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 100),
  target_table text NOT NULL CHECK (char_length(trim(target_table)) BETWEEN 2 AND 80),
  target_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_audit_logs TO authenticated;
GRANT SELECT, INSERT ON public.admin_audit_logs TO service_role;

DROP POLICY IF EXISTS admin_audit_logs_select_admin ON public.admin_audit_logs;
CREATE POLICY admin_audit_logs_select_admin
  ON public.admin_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

-- ---------------------------------------------------------------------------
-- 5. Additive Read-Only Admin RLS Policies (Customer Policies Unchanged)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select_admin ON public.profiles;
CREATE POLICY profiles_select_admin
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS policies_select_admin ON public.policies;
CREATE POLICY policies_select_admin
  ON public.policies
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS payments_select_admin ON public.payments;
CREATE POLICY payments_select_admin
  ON public.payments
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

DROP POLICY IF EXISTS nominees_select_admin ON public.nominees;
CREATE POLICY nominees_select_admin
  ON public.nominees
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

-- ---------------------------------------------------------------------------
-- 6. Scoped Administrator Overview & RAG Read RPCs (Protects RAG Table Grants)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_overview_metrics()
RETURNS TABLE (
  total_customers bigint,
  total_policies bigint,
  total_payments_amount numeric,
  total_payments_count bigint,
  active_rag_documents bigint,
  total_rag_documents bigint,
  total_rag_chunks bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT COUNT(*) FROM public.profiles)::bigint,
    (SELECT COUNT(*) FROM public.policies)::bigint,
    (SELECT COALESCE(SUM(amount), 0) FROM public.payments)::numeric,
    (SELECT COUNT(*) FROM public.payments)::bigint,
    (SELECT COUNT(*) FROM public.rag_documents WHERE is_active = true)::bigint,
    (SELECT COUNT(*) FROM public.rag_documents)::bigint,
    (SELECT COUNT(*) FROM public.rag_chunks)::bigint;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_overview_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_overview_metrics() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_rag_documents()
RETURNS TABLE (
  id uuid,
  slug text,
  title text,
  category text,
  language text,
  verification_status text,
  source_url text,
  is_active boolean,
  chunk_count bigint,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    d.id,
    d.slug,
    d.title,
    d.category,
    d.language,
    d.verification_status,
    d.source_url,
    d.is_active,
    COUNT(c.id)::bigint AS chunk_count,
    d.updated_at
  FROM public.rag_documents d
  LEFT JOIN public.rag_chunks c ON c.document_id = d.id
  GROUP BY d.id
  ORDER BY d.updated_at DESC, d.slug ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_rag_documents() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_rag_documents() TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. Scoped Administrator Mutation RPCs (with Atomic Audit Logging)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_update_plan_metadata(
  p_plan_id text,
  p_tag text,
  p_summary text,
  p_is_popular boolean,
  p_verification_status text,
  p_source_url text DEFAULT NULL
)
RETURNS TABLE (
  id text,
  tag text,
  summary text,
  is_popular boolean,
  verification_status text,
  source_url text,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_id uuid;
  v_norm_plan_id text;
  v_norm_tag text;
  v_norm_summary text;
  v_norm_ver text;
  v_norm_url text;
  v_updated public.plans%ROWTYPE;
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required'
      USING ERRCODE = '42501';
  END IF;
  v_admin_id := auth.uid();

  v_norm_plan_id := NULLIF(trim(COALESCE(p_plan_id, '')), '');
  v_norm_tag := NULLIF(trim(COALESCE(p_tag, '')), '');
  v_norm_summary := NULLIF(trim(COALESCE(p_summary, '')), '');
  v_norm_ver := NULLIF(trim(COALESCE(p_verification_status, '')), '');
  v_norm_url := NULLIF(trim(COALESCE(p_source_url, '')), '');

  IF v_norm_plan_id IS NULL OR v_norm_tag IS NULL OR v_norm_summary IS NULL OR v_norm_ver IS NULL OR p_is_popular IS NULL THEN
    RAISE EXCEPTION 'Invalid plan metadata parameters'
      USING ERRCODE = '22023';
  END IF;

  IF char_length(v_norm_tag) > 60 OR char_length(v_norm_summary) > 1000 OR char_length(v_norm_ver) > 120 THEN
    RAISE EXCEPTION 'Plan metadata field exceeds allowed length'
      USING ERRCODE = '22023';
  END IF;

  IF v_norm_url IS NOT NULL AND v_norm_url !~* '^https?://' THEN
    RAISE EXCEPTION 'source_url must start with http:// or https://'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.plans pl
  SET
    tag = v_norm_tag,
    summary = v_norm_summary,
    is_popular = p_is_popular,
    verification_status = v_norm_ver,
    source_url = v_norm_url
  WHERE pl.id = v_norm_plan_id
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan not found: %', v_norm_plan_id
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.admin_audit_logs (
    admin_user_id,
    action,
    target_table,
    target_id,
    details
  )
  VALUES (
    v_admin_id,
    'update_plan_metadata',
    'plans',
    v_updated.id,
    jsonb_build_object(
      'tag', v_updated.tag,
      'is_popular', v_updated.is_popular,
      'verification_status', v_updated.verification_status
    )
  );

  RETURN QUERY
  SELECT
    v_updated.id,
    v_updated.tag,
    v_updated.summary,
    v_updated.is_popular,
    v_updated.verification_status,
    v_updated.source_url,
    v_updated.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_plan_metadata(
  text, text, text, boolean, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_plan_metadata(
  text, text, text, boolean, text, text
) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_toggle_rag_document_active(
  p_document_id uuid,
  p_is_active boolean
)
RETURNS TABLE (
  id uuid,
  slug text,
  is_active boolean,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_id uuid;
  v_doc public.rag_documents%ROWTYPE;
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required'
      USING ERRCODE = '42501';
  END IF;
  v_admin_id := auth.uid();

  IF p_document_id IS NULL OR p_is_active IS NULL THEN
    RAISE EXCEPTION 'p_document_id and p_is_active are required'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.rag_documents d
  SET is_active = p_is_active
  WHERE d.id = p_document_id
  RETURNING * INTO v_doc;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'RAG document not found: %', p_document_id
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.admin_audit_logs (
    admin_user_id,
    action,
    target_table,
    target_id,
    details
  )
  VALUES (
    v_admin_id,
    'toggle_rag_document_active',
    'rag_documents',
    v_doc.id::text,
    jsonb_build_object(
      'slug', v_doc.slug,
      'is_active', v_doc.is_active
    )
  );

  RETURN QUERY
  SELECT
    v_doc.id,
    v_doc.slug,
    v_doc.is_active,
    v_doc.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_toggle_rag_document_active(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_toggle_rag_document_active(uuid, boolean) TO authenticated;
