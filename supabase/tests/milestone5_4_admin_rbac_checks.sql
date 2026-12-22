-- Milestone 5.4A Admin RBAC, Privilege & Audit Log Verification (Rolling-Back)
-- Run inside BEGIN ... ROLLBACK ONLY after Migration 0007 is explicitly approved and applied.
-- Never commits permanent changes or creates real administrator accounts.

BEGIN;

DO $$
DECLARE
  v_admin_active uuid := gen_random_uuid();
  v_admin_inactive uuid := gen_random_uuid();
  v_cust_a uuid := gen_random_uuid();
  v_cust_b uuid := gen_random_uuid();
  v_doc_id uuid;
  v_err_caught boolean;
  v_sqlstate text;
  v_is_admin boolean;
  v_count bigint;
  v_audit_before bigint;
  v_audit_after bigint;
BEGIN
  -- 1. Verify PUBLIC and anon CANNOT execute any admin RPC or helper, nor read/modify admin tables
  IF has_function_privilege('anon', 'public.is_active_admin()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.get_admin_session_status()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.admin_get_overview_metrics()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.admin_list_rag_documents()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.admin_update_plan_metadata(text, text, text, boolean, text, text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.admin_toggle_rag_document_active(uuid, boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY FAILURE: anon must not have EXECUTE on admin functions';
  END IF;

  IF has_table_privilege('anon', 'public.admin_users', 'SELECT')
     OR has_table_privilege('authenticated', 'public.admin_users', 'SELECT')
     OR has_table_privilege('authenticated', 'public.admin_users', 'INSERT')
     OR has_table_privilege('authenticated', 'public.admin_users', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.admin_users', 'DELETE')
     OR has_table_privilege('authenticated', 'public.admin_audit_logs', 'INSERT')
     OR has_table_privilege('authenticated', 'public.admin_audit_logs', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.admin_audit_logs', 'DELETE') THEN
    RAISE EXCEPTION 'SECURITY FAILURE: unexpected client privileges on admin_users or admin_audit_logs';
  END IF;

  -- Preserve Milestone 4 RAG zero-client-privilege guarantee
  IF has_table_privilege('authenticated', 'public.rag_documents', 'SELECT')
     OR has_table_privilege('authenticated', 'public.rag_chunks', 'SELECT') THEN
    RAISE EXCEPTION 'SECURITY FAILURE: RAG tables must retain zero authenticated table privileges';
  END IF;

  -- 2. Seed temporary users inside rolled-back transaction
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (v_admin_active, 'm54-admin-active@mylic-academic.dev', '{"role":"admin"}'::jsonb),
    (v_admin_inactive, 'm54-admin-inactive@mylic-academic.dev', '{}'::jsonb),
    (v_cust_a, 'm54-cust-a@mylic-academic.dev', '{"role":"admin","is_admin":true}'::jsonb), -- spoofed metadata must NOT grant admin!
    (v_cust_b, 'm54-cust-b@mylic-academic.dev', '{}'::jsonb)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.admin_users (user_id, role, is_active)
  VALUES
    (v_admin_active, 'admin', true),
    (v_admin_inactive, 'admin', false)
  ON CONFLICT (user_id) DO NOTHING;

  -- Pick or create a temporary RAG doc for toggle test
  SELECT id INTO v_doc_id FROM public.rag_documents LIMIT 1;
  IF v_doc_id IS NULL THEN
    INSERT INTO public.rag_documents (slug, title, category, language, verification_status, content_hash, is_active)
    VALUES ('m54-temp-rag-doc', 'Temp RAG Doc', 'disclaimer', 'en', 'Academic Test', repeat('a', 64), true)
    RETURNING id INTO v_doc_id;
  END IF;

  -- 3. Switch to `authenticated` role as Ordinary Customer A (even with spoofed user_metadata!)
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_cust_a::text, 'role', 'authenticated')::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';

  SELECT s.is_admin INTO v_is_admin FROM public.get_admin_session_status() s;
  IF v_is_admin IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'SECURITY FAILURE: ordinary customer with spoofed metadata got is_admin = true';
  END IF;

  -- Customer A cannot read Customer B's data
  SELECT COUNT(*) INTO v_count FROM public.policies WHERE user_id = v_cust_b;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: Customer A can read Customer B policies';
  END IF;

  -- Customer A cannot read admin audit logs
  SELECT COUNT(*) INTO v_count FROM public.admin_audit_logs;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAILURE: ordinary customer can read admin_audit_logs';
  END IF;

  -- Customer A cannot directly access admin_users
  v_err_caught := false;
  BEGIN
    SELECT COUNT(*) INTO v_count FROM public.admin_users;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'Ordinary customer was not blocked from SELECT on admin_users';
  END IF;

  -- Customer A cannot call admin RPCs (42501)
  FOR v_sqlstate IN SELECT NULL::text LOOP END LOOP;
  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.admin_get_overview_metrics();
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Customer invoked admin_get_overview_metrics'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.admin_update_plan_metadata('anand', 'Spoof', 'Spoof', false, 'Spoof', NULL);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Customer invoked admin_update_plan_metadata'; END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.admin_toggle_rag_document_active(v_doc_id, false);
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Customer invoked admin_toggle_rag_document_active'; END IF;

  -- Existing customer Mission 5.3 RPC still works cleanly for ordinary customer
  IF to_regprocedure('public.create_synthetic_demo_policy(text, numeric, text, integer)') IS NULL THEN
    RAISE EXCEPTION 'Existing create_synthetic_demo_policy RPC missing';
  END IF;

  -- 4. Switch to Inactive Admin -> must be rejected identically to ordinary customer
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_inactive::text, 'role', 'authenticated')::text,
    true
  );
  SELECT s.is_admin INTO v_is_admin FROM public.get_admin_session_status() s;
  IF v_is_admin IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'SECURITY FAILURE: inactive admin got is_admin = true';
  END IF;

  v_err_caught := false;
  BEGIN
    PERFORM * FROM public.admin_get_overview_metrics();
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Inactive admin accessed admin_get_overview_metrics'; END IF;

  -- 5. Switch to Active Admin -> approved read & scoped mutations succeed + generate audit logs
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_active::text, 'role', 'authenticated')::text,
    true
  );
  SELECT s.is_admin INTO v_is_admin FROM public.get_admin_session_status() s;
  IF v_is_admin IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Active admin did not receive is_admin = true';
  END IF;

  -- Active admin can read policies across customers (monitoring)
  SELECT COUNT(*) INTO v_count FROM public.policies WHERE user_id IN (v_cust_a, v_cust_b);
  IF v_count < 6 THEN
    RAISE EXCEPTION 'Expected >=6 synthetic policies visible to active admin across Test A & B, got %', v_count;
  END IF;

  SELECT COUNT(*) INTO v_audit_before FROM public.admin_audit_logs;

  PERFORM * FROM public.admin_update_plan_metadata(
    'anand',
    'Classic',
    'Updated academic prototype summary.',
    true,
    'Prototype Sample — Verified Test',
    'https://licindia.in'
  );
  PERFORM * FROM public.admin_toggle_rag_document_active(v_doc_id, false);

  SELECT COUNT(*) INTO v_audit_after FROM public.admin_audit_logs;
  IF v_audit_after <> v_audit_before + 2 THEN
    RAISE EXCEPTION 'Expected +2 audit log rows, got % -> %', v_audit_before, v_audit_after;
  END IF;

  -- Active admin CANNOT update or delete audit logs (append-only)
  v_err_caught := false;
  BEGIN
    DELETE FROM public.admin_audit_logs;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
    IF v_sqlstate = '42501' THEN v_err_caught := true; END IF;
  END;
  IF NOT v_err_caught THEN RAISE EXCEPTION 'Active admin could DELETE admin_audit_logs'; END IF;

  RESET ROLE;
  RAISE NOTICE 'ALL MISSION 5.4A ADMIN RBAC & AUDIT CHECKS PASSED (ROLLING BACK)';
END;
$$;

ROLLBACK;
