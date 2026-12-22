-- Milestone 4.1 RAG Schema, Security & Privilege Verification (Local-Prepared, Rolling-Back)
--
-- IMPORTANT:
--   * Execute inside a single transaction (BEGIN ... ROLLBACK) after Migration 0005 is approved and pushed.
--   * Verifies vector extension schema placement, HNSW index, SECURITY INVOKER definition,
--     explicit privilege denials for PUBLIC/anon/authenticated, and service_role similarity matching.

BEGIN;

DO $$
DECLARE
  v_ext_schema text;
  v_rls_docs boolean;
  v_rls_chunks boolean;
  v_policy_count integer;
  v_prosecdef boolean;
  v_proconfig text[];
  v_hnsw_exists boolean;
  v_public_acl_exists boolean;
  v_err_caught boolean;
  v_invalid_threshold double precision;
  v_invalid_thresholds double precision[] := ARRAY[1.5, -1.5, 'NaN'::double precision, NULL::double precision];
  v_doc_active uuid;
  v_doc_inactive uuid;
  v_unit_vec extensions.vector(768) := ('[1,' || repeat('0,', 766) || '0]')::extensions.vector(768);
  v_match_count integer;
  v_top_slug text;
  v_top_sim double precision;
BEGIN
  -- 1. Verify pgvector extension is installed inside `extensions` schema
  SELECT n.nspname
  INTO v_ext_schema
  FROM pg_extension e
  JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'vector';

  IF v_ext_schema IS DISTINCT FROM 'extensions' THEN
    RAISE EXCEPTION 'Expected vector extension in extensions schema, got: %', v_ext_schema;
  END IF;

  -- 2. Verify tables exist with RLS enabled and zero client-facing policies
  SELECT c.relrowsecurity
  INTO v_rls_docs
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'rag_documents';

  SELECT c.relrowsecurity
  INTO v_rls_chunks
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'rag_chunks';

  IF v_rls_docs IS NOT TRUE OR v_rls_chunks IS NOT TRUE THEN
    RAISE EXCEPTION 'RLS must be enabled on both rag_documents and rag_chunks';
  END IF;

  SELECT count(*)
  INTO v_policy_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('rag_documents', 'rag_chunks');

  IF v_policy_count <> 0 THEN
    RAISE EXCEPTION 'Expected zero client-facing RLS policies on RAG tables, found: %', v_policy_count;
  END IF;

  -- 3. Verify HNSW cosine index exists and uses extensions.vector_cosine_ops
  SELECT EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class idx ON idx.oid = i.indexrelid
    JOIN pg_namespace idx_ns ON idx_ns.oid = idx.relnamespace
    JOIN pg_class tbl ON tbl.oid = i.indrelid
    JOIN pg_namespace tbl_ns ON tbl_ns.oid = tbl.relnamespace
    JOIN pg_am am ON am.oid = idx.relam
    JOIN pg_opclass opc ON opc.oid = i.indclass[0]
    JOIN pg_namespace opc_ns ON opc_ns.oid = opc.opcnamespace
    WHERE idx_ns.nspname = 'public'
      AND idx.relname = 'idx_rag_chunks_embedding_hnsw'
      AND tbl_ns.nspname = 'public'
      AND tbl.relname = 'rag_chunks'
      AND am.amname = 'hnsw'
      AND opc_ns.nspname = 'extensions'
      AND opc.opcname = 'vector_cosine_ops'
  ) INTO v_hnsw_exists;

  IF NOT v_hnsw_exists THEN
    RAISE EXCEPTION 'Missing HNSW cosine index idx_rag_chunks_embedding_hnsw with extensions.vector_cosine_ops';
  END IF;

  -- 4. Verify match_knowledge_chunks signature, SECURITY INVOKER, and safe search_path
  IF to_regprocedure('public.match_knowledge_chunks(extensions.vector, double precision, integer)') IS NULL THEN
    RAISE EXCEPTION 'Missing or mismatched signature for public.match_knowledge_chunks';
  END IF;

  SELECT p.prosecdef, p.proconfig
  INTO v_prosecdef, v_proconfig
  FROM pg_proc p
  WHERE p.oid = to_regprocedure('public.match_knowledge_chunks(extensions.vector, double precision, integer)');

  IF v_prosecdef IS NOT FALSE THEN
    RAISE EXCEPTION 'match_knowledge_chunks must be SECURITY INVOKER (prosecdef = false)';
  END IF;

  IF NOT ('search_path=""' = ANY(COALESCE(v_proconfig, ARRAY[]::text[]))) THEN
    RAISE EXCEPTION 'match_knowledge_chunks must pin search_path = ""';
  END IF;

  -- 5. Verify privilege boundaries via ACL inspection (PUBLIC grantee OID 0) + role checks
  SELECT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r'::"char", c.relowner))) AS acl
    WHERE n.nspname = 'public'
      AND c.relname IN ('rag_documents', 'rag_chunks')
      AND acl.grantee = 0::oid
  ) INTO v_public_acl_exists;

  IF v_public_acl_exists THEN
    RAISE EXCEPTION 'Unexpected PUBLIC (grantee OID 0) ACL entry found on RAG tables';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_proc p
    CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f'::"char", p.proowner))) AS acl
    WHERE p.oid = to_regprocedure('public.match_knowledge_chunks(extensions.vector, double precision, integer)')
      AND acl.grantee = 0::oid
  ) INTO v_public_acl_exists;

  IF v_public_acl_exists THEN
    RAISE EXCEPTION 'Unexpected PUBLIC (grantee OID 0) ACL entry found on match_knowledge_chunks';
  END IF;

  IF has_table_privilege('anon', 'public.rag_documents', 'SELECT')
     OR has_table_privilege('anon', 'public.rag_documents', 'INSERT')
     OR has_table_privilege('anon', 'public.rag_documents', 'UPDATE')
     OR has_table_privilege('anon', 'public.rag_documents', 'DELETE')
     OR has_table_privilege('anon', 'public.rag_chunks', 'SELECT')
     OR has_table_privilege('anon', 'public.rag_chunks', 'INSERT')
     OR has_table_privilege('anon', 'public.rag_chunks', 'UPDATE')
     OR has_table_privilege('anon', 'public.rag_chunks', 'DELETE')
     OR has_table_privilege('authenticated', 'public.rag_documents', 'SELECT')
     OR has_table_privilege('authenticated', 'public.rag_documents', 'INSERT')
     OR has_table_privilege('authenticated', 'public.rag_documents', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.rag_documents', 'DELETE')
     OR has_table_privilege('authenticated', 'public.rag_chunks', 'SELECT')
     OR has_table_privilege('authenticated', 'public.rag_chunks', 'INSERT')
     OR has_table_privilege('authenticated', 'public.rag_chunks', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.rag_chunks', 'DELETE')
     OR has_function_privilege('anon', 'public.match_knowledge_chunks(extensions.vector, double precision, integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.match_knowledge_chunks(extensions.vector, double precision, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected privilege granted to anon or authenticated on RAG objects';
  END IF;

  IF NOT has_schema_privilege('service_role', 'public', 'USAGE')
     OR NOT has_schema_privilege('service_role', 'extensions', 'USAGE')
     OR NOT has_table_privilege('service_role', 'public.rag_documents', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.rag_documents', 'INSERT')
     OR NOT has_table_privilege('service_role', 'public.rag_documents', 'UPDATE')
     OR NOT has_table_privilege('service_role', 'public.rag_documents', 'DELETE')
     OR NOT has_table_privilege('service_role', 'public.rag_chunks', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.rag_chunks', 'INSERT')
     OR NOT has_table_privilege('service_role', 'public.rag_chunks', 'UPDATE')
     OR NOT has_table_privilege('service_role', 'public.rag_chunks', 'DELETE')
     OR NOT has_function_privilege('service_role', 'public.match_knowledge_chunks(extensions.vector, double precision, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role is missing required RAG privileges';
  END IF;

  -- 6. Seed temporary active + inactive docs/chunks (rolled back at end)
  INSERT INTO public.rag_documents (
    slug, title, category, language, verification_status, source_url, content_hash, is_active
  )
  VALUES
    (
      'test-rag-active-doc',
      'Synthetic Test Concept',
      'insurance_concept',
      'en',
      'Academic Test Reference',
      NULL,
      repeat('a', 64),
      true
    ),
    (
      'test-rag-inactive-doc',
      'Inactive Test Concept',
      'insurance_concept',
      'en',
      'Academic Test Reference',
      NULL,
      repeat('b', 64),
      false
    );

  SELECT id INTO v_doc_active FROM public.rag_documents WHERE slug = 'test-rag-active-doc';
  SELECT id INTO v_doc_inactive FROM public.rag_documents WHERE slug = 'test-rag-inactive-doc';

  INSERT INTO public.rag_chunks (document_id, chunk_index, content, embedding)
  VALUES
    (v_doc_active, 0, 'Active test chunk for pgvector cosine similarity check.', v_unit_vec),
    (v_doc_inactive, 0, 'Inactive test chunk that must be excluded by is_active.', v_unit_vec);

  -- 7. Confirm authenticated role is rejected (42501) on direct table and RPC calls
  v_err_caught := false;
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM 1 FROM public.rag_documents LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_err_caught := true;
  END;
  RESET ROLE;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'authenticated was able to select from rag_documents';
  END IF;

  v_err_caught := false;
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM * FROM public.match_knowledge_chunks(v_unit_vec, 0.55, 4);
  EXCEPTION WHEN insufficient_privilege THEN
    v_err_caught := true;
  END;
  RESET ROLE;
  IF NOT v_err_caught THEN
    RAISE EXCEPTION 'authenticated was able to execute match_knowledge_chunks';
  END IF;

  -- 8. Confirm service_role retrieves only the active matching chunk
  SET LOCAL ROLE service_role;
  SELECT count(*), max(slug), max(similarity)
  INTO v_match_count, v_top_slug, v_top_sim
  FROM public.match_knowledge_chunks(v_unit_vec, 0.55, 4)
  WHERE slug IN ('test-rag-active-doc', 'test-rag-inactive-doc');
  RESET ROLE;

  IF v_match_count IS DISTINCT FROM 1
     OR v_top_slug IS DISTINCT FROM 'test-rag-active-doc'
     OR v_top_sim IS NULL
     OR v_top_sim < 0.999 THEN
    RAISE EXCEPTION 'Unexpected match_knowledge_chunks result: count=%, slug=%, sim=%',
      v_match_count, v_top_slug, v_top_sim;
  END IF;

  -- 9. Confirm invalid match_threshold values are explicitly rejected (22023)
  FOREACH v_invalid_threshold IN ARRAY v_invalid_thresholds LOOP
    v_err_caught := false;
    SET LOCAL ROLE service_role;
    BEGIN
      PERFORM * FROM public.match_knowledge_chunks(v_unit_vec, v_invalid_threshold, 4);
    EXCEPTION WHEN invalid_parameter_value THEN
      v_err_caught := true;
    END;
    RESET ROLE;
    IF NOT v_err_caught THEN
      RAISE EXCEPTION 'Invalid match_threshold (%) was not rejected with SQLSTATE 22023',
        v_invalid_threshold;
    END IF;
  END LOOP;
END;
$$;

ROLLBACK;
