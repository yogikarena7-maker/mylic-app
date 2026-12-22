-- Migration 5: Milestone 4 Curated RAG Knowledge Base, pgvector Search & Least-Privilege Access
-- Forward-only migration: does not alter migrations 001-004 or existing customer/policy/payment RLS.
-- Private user data (profiles, policies, nominees, payments) is NEVER stored in these tables.

-- ---------------------------------------------------------------------------
-- 1. Pre-flight Safety Checks & pgvector Setup inside `extensions` schema
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS extensions;

DO $$
DECLARE
  v_ext_schema text;
  v_conflict text;
BEGIN
  -- Fail fast if pgvector is already installed outside `extensions` (never relocate automatically).
  SELECT n.nspname
  INTO v_ext_schema
  FROM pg_extension e
  JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'vector';

  IF v_ext_schema IS NOT NULL AND v_ext_schema <> 'extensions' THEN
    RAISE EXCEPTION
      'pgvector extension is already installed in schema "%" instead of "extensions". Resolve manually before running Migration 0005.',
      v_ext_schema;
  END IF;

  -- Confirm shared updated_at trigger function from Migration 0001 exists.
  IF to_regprocedure('public.set_updated_at()') IS NULL THEN
    RAISE EXCEPTION
      'Required trigger function public.set_updated_at() is missing. Apply earlier migrations first.';
  END IF;

  -- Fail fast on any pre-existing RAG objects so nothing is silently overwritten.
  IF to_regclass('public.rag_documents') IS NOT NULL THEN
    v_conflict := 'table public.rag_documents';
  ELSIF to_regclass('public.rag_chunks') IS NOT NULL THEN
    v_conflict := 'table public.rag_chunks';
  ELSIF to_regclass('public.idx_rag_documents_active_cat') IS NOT NULL THEN
    v_conflict := 'index public.idx_rag_documents_active_cat';
  ELSIF to_regclass('public.idx_rag_chunks_document_id') IS NOT NULL THEN
    v_conflict := 'index public.idx_rag_chunks_document_id';
  ELSIF to_regclass('public.idx_rag_chunks_embedding_hnsw') IS NOT NULL THEN
    v_conflict := 'index public.idx_rag_chunks_embedding_hnsw';
  ELSIF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'match_knowledge_chunks'
  ) THEN
    v_conflict := 'function public.match_knowledge_chunks';
  END IF;

  IF v_conflict IS NOT NULL THEN
    RAISE EXCEPTION
      'Pre-existing object conflict detected (%). Aborting Migration 0005 instead of overwriting.',
      v_conflict;
  END IF;
END;
$$;

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

DO $$
BEGIN
  IF to_regtype('extensions.vector') IS NULL THEN
    RAISE EXCEPTION 'extensions.vector type did not resolve after enabling pgvector.';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Curated RAG Knowledge Documents (metadata & source verification status)
-- ---------------------------------------------------------------------------
CREATE TABLE public.rag_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) BETWEEN 2 AND 120),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 200),
  category text NOT NULL CHECK (
    category IN ('plan_sample', 'insurance_concept', 'servicing_guide', 'disclaimer')
  ),
  language text NOT NULL DEFAULT 'en' CHECK (
    language IN ('en', 'hi', 'bilingual')
  ),
  verification_status text NOT NULL CHECK (char_length(trim(verification_status)) >= 3),
  source_url text,
  content_hash text NOT NULL CHECK (char_length(trim(content_hash)) = 64),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rag_documents_active_cat
  ON public.rag_documents (is_active, category);

CREATE TRIGGER trg_rag_documents_updated_at
  BEFORE UPDATE ON public.rag_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Curated RAG Vector Chunks (768-dim unit-normalized gemini-embedding-001)
-- ---------------------------------------------------------------------------
CREATE TABLE public.rag_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.rag_documents(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL CHECK (chunk_index >= 0),
  content text NOT NULL CHECK (char_length(trim(content)) >= 10),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  embedding extensions.vector(768) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX idx_rag_chunks_document_id
  ON public.rag_chunks (document_id);

-- 768 dimensions stays within pgvector's 2000-dim HNSW limit.
-- Both ingested chunks and query embeddings must be L2-normalized to unit length.
CREATE INDEX idx_rag_chunks_embedding_hnsw
  ON public.rag_chunks
  USING hnsw (embedding extensions.vector_cosine_ops);

-- ---------------------------------------------------------------------------
-- 4. SECURITY INVOKER Vector Similarity Search RPC (service_role only)
-- ---------------------------------------------------------------------------
-- Note: 0.55 is an initial empirical threshold subject to Mission 4.4 evaluation.
CREATE FUNCTION public.match_knowledge_chunks(
  query_embedding extensions.vector(768),
  match_threshold double precision DEFAULT 0.55,
  match_count integer DEFAULT 4
)
RETURNS TABLE (
  document_id uuid,
  slug text,
  title text,
  category text,
  verification_status text,
  source_url text,
  doc_updated_at timestamptz,
  chunk_index integer,
  content text,
  similarity double precision
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF match_threshold IS NULL
     OR match_threshold = 'NaN'::double precision
     OR match_threshold < -1
     OR match_threshold > 1 THEN
    RAISE EXCEPTION 'match_threshold must be between -1 and 1 (got %)', match_threshold
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    d.id AS document_id,
    d.slug,
    d.title,
    d.category,
    d.verification_status,
    d.source_url,
    d.updated_at AS doc_updated_at,
    c.chunk_index,
    c.content,
    1 - (c.embedding OPERATOR(extensions.<=>) query_embedding) AS similarity
  FROM public.rag_chunks AS c
  INNER JOIN public.rag_documents AS d
    ON d.id = c.document_id
  WHERE d.is_active = true
    AND 1 - (c.embedding OPERATOR(extensions.<=>) query_embedding) >= match_threshold
  ORDER BY c.embedding OPERATOR(extensions.<=>) query_embedding ASC
  LIMIT LEAST(GREATEST(COALESCE(match_count, 4), 1), 10);
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Tightened Row Level Security & Explicit Role Privilege Grants
-- ---------------------------------------------------------------------------
ALTER TABLE public.rag_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_chunks ENABLE ROW LEVEL SECURITY;

-- Zero table access for PUBLIC, anon, or authenticated clients (no permissive policies)
REVOKE ALL ON public.rag_documents FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.rag_chunks FROM PUBLIC, anon, authenticated;

-- Explicit server/admin privileges for service_role (required alongside BYPASSRLS)
GRANT USAGE ON SCHEMA public, extensions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rag_documents TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rag_chunks TO service_role;

-- Restrict similarity search RPC strictly to service_role (mitra Edge Function)
REVOKE ALL ON FUNCTION public.match_knowledge_chunks(
  extensions.vector, double precision, integer
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.match_knowledge_chunks(
  extensions.vector, double precision, integer
) TO service_role;
