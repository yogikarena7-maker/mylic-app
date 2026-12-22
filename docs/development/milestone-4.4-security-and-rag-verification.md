# MyLIC Milestone 4.4 — Backend Security & RAG Verification Report

> **Scope (Mission 4.4 Historical Record):** Mission 4.4 itself was executed locally using mocked dependencies.
>
> **Mission 4.6 Update:** Migration `0005`, live `milestone4_rag_security_checks.sql`, `10`-doc/`19`-chunk RAG corpus ingestion, `GEMINI_API_KEY` secret configuration, and `mitra` Edge Function deployment (switched to `gemini-3.5-flash-lite` + `gemini-embedding-001`) were subsequently executed and verified on production (`ytkagcuobuatypecrxuh`). See [`milestone-4-final-report.md`](milestone-4-final-report.md).

---

## 1. Mission Objective

Independently verify that the **Mitra AI** Supabase Edge Function backend, curated RAG knowledge corpus, ingestion pipeline, and PostgreSQL/pgvector schema maintain strict authentication, cross-user isolation, service-role containment, input/body bounds, prompt-injection defense in depth, language/policy-intent accuracy, timeout budgets, and secret hygiene.

## 2. Actual Architecture Inspected

```
Mobile client (Bearer JWT + POST { message, language? })
  └─► Supabase Edge Function (`supabase/functions/mitra/index.ts` -> `handler.ts`)
        ├─ 1. JWT verification via `userClient.auth.getUser(token)` (ignores client `user_id`)
        ├─ 2. Conditional anonymized policy summary via RLS-protected `userClient.from("policies")`
        ├─ 3. Query embedding via `gemini-embedding-001` (`RETRIEVAL_QUERY`, 768 dims, L2 unit norm)
        ├─ 4. Vector retrieval via `serviceClient.rpc("match_knowledge_chunks")` (`0.55`, top 4)
        └─ 5. Answer generation via `gemini-3.8-flash` (hardened `systemInstruction` + delimiter neutralization)
```

## 3. Files Inspected

- `supabase/functions/mitra/index.ts`
- `supabase/functions/mitra/handler.ts`
- `scripts/test-mitra-edge-function.mjs`
- `scripts/test-milestone4-4-verification.mjs` *(added for Mission 4.4 verification)*
- `scripts/ingest-rag-docs.mjs`
- `scripts/test-rag-ingestion.mjs`
- `supabase/migrations/202612010005_rag_knowledge_base.sql` *(read-only)*
- `supabase/tests/milestone4_rag_security_checks.sql` *(read-only)*
- `docs/rag-corpus/manifest.json`, `docs/rag-corpus/README.md`, and `docs/rag-corpus/sources/*.md`
- `docs/development/mitra-edge-function.md` & `docs/development/environment-variables.md`
- `package.json`, `.env.example`

## 4. Security Boundary Matrix

| Boundary | Enforcement Mechanism Inspected | Verification Method | Status |
|---|---|---|---|
| Caller Authentication | `Bearer <jwt>` required; `userClient.auth.getUser(jwt)` | Mocked unit tests + static code review | **PASS (Mocked)** |
| User Policy Isolation | Verified `user.id` passed to RLS `userClient.from("policies")` | Dual-user mock tests (`User A` vs `User B`) | **PASS (Mocked)** |
| Real PostgreSQL RLS Enforcement | `auth.uid() = user_id` in Migration `0001` | Local PostgreSQL not running; remote untouched | **NOT VERIFIED** |
| Service-Role Containment | `serviceClient` restricted to `rpc("match_knowledge_chunks")` | Mocked client spy + static code review | **PASS (Mocked)** |
| Secret & PII Non-Disclosure | `redactSecrets()`, `sanitizePoliciesForPrompt()`, header-only API keys | Mocked leak assertions + secret scan | **PASS** |
| Request Bounds & Override Blocking | `POST`-only, 16 KiB stream cap, 2,000-char limit, forbidden key check | Stream cancellation & boundary unit tests | **PASS (Mocked)** |
| Prompt-Injection Defense | Hardened `systemInstruction` + `neutralizeDelimiters()` (`‹`/`›`) | Adversarial user/chunk/policy prompt tests | **PASS (Mocked defense in depth)** |
| Live Gemini / Remote RAG DB | `gemini-embedding-001`, `gemini-3.8-flash`, Migration `0005` | Held per local-only safety boundary | **NOT VERIFIED** |

## 5. Authentication Test Results (Mocked)

- Rejected missing `Authorization`, `""`, `"Bearer "`, `"Bearer    "`, `"Basic ..."`, unprefixed token, and invalid JWT with HTTP `401` before policy lookup, RAG RPC, or Gemini calls.
- Ignored client-supplied `user_id`, `auth`, and `role` body fields (`verifiedUserId` came strictly from `userClient.auth.getUser()`).

## 6. User Isolation Test Results (Mocked)

- Simulated database holding both **User A** (`user-a-001`) and **User B** (`user-b-002`) synthetic policies plus PII fields (`full_name`, `email`, `demo_customer_code`, `synthetic_policy_no`, `id`).
- User A requests with spoofed `user_id: "user-b-002"` returned only `Jeevan Anand Alpha` (User A); User B requests returned only `Jeevan Umang Beta` (User B). Cross-user data and PII never appeared in Gemini prompts or HTTP responses.

## 7. Service-Role Isolation Results (Static + Mocked)

- Static inspection of `index.ts` and `handler.ts` confirmed `SUPABASE_SERVICE_ROLE_KEY` is read strictly server-side, never returned to clients, and `serviceClient` only exposes/calls `rpc("match_knowledge_chunks", ...)`.

## 8. Request Validation Results (Mocked)

- `GET`, `PUT`, `DELETE`, `PATCH`, and `OPTIONS` rejected with HTTP `405`.
- Malformed JSON, non-object bodies, `""`, whitespace-only, non-string, and `2001`-char messages rejected with `400`; `2000`-char valid message accepted.
- Exact `MAX_RAW_BODY_BYTES` (`16,384` bytes) and `16,383` bytes succeeded; oversized streamed bodies triggered `reader.cancel()` early without consuming the full stream and returned `400 PAYLOAD_TOO_LARGE` before JSON parsing or Gemini calls.
- Oversized `Content-Length` rejected before reading; invalid non-numeric `Content-Length` stayed bounded by streaming byte counter.
- Forbidden keys (`systemPrompt`, `model`, `embedding`, `sql`, `sources`) rejected `400`; extra fields (`match_threshold: 0.01`, `match_count: 100`, `policies: [...]`) ignored cleanly (`0.55`, `4`, and DB policies preserved).

## 9. RAG SQL Review Results (Static Only)

- **Schema (`202612010005_rag_knowledge_base.sql`):** Verified `extensions` schema check & `vector` conflict guard, `rag_documents` and `rag_chunks` columns/checks/`ON DELETE CASCADE`, `extensions.vector(768)`, `idx_rag_documents_active_cat`, `idx_rag_chunks_document_id`, and `idx_rag_chunks_embedding_hnsw USING hnsw (embedding extensions.vector_cosine_ops)`.
- **RPC (`public.match_knowledge_chunks`):** Verified `extensions.vector(768)` input, default `0.55` threshold validated within `[-1, 1]` (raises `22023`), `LIMIT LEAST(GREATEST(COALESCE(match_count, 4), 1), 10)`, `WHERE d.is_active = true`, `1 - (c.embedding OPERATOR(extensions.<=>) query_embedding)`, `SECURITY INVOKER` (`prosecdef = false`), `SET search_path = ''`, and `REVOKE ALL` from `PUBLIC, anon, authenticated` with `GRANT EXECUTE` to `service_role`.
- **SQL Verification Script (`milestone4_rag_security_checks.sql`):** Static SQL balance & clause checks passed; requires a live PostgreSQL instance with Migration `0005` (`BEGIN; ... ROLLBACK;`), so live SQL execution is **NOT VERIFIED**.

## 10. Retrieval Behavior Results (Mocked)

- Confirmed 4 active chunks returned cleanly with preserved deduplicated `sources` metadata and `grounded: true`.
- Confirmed similarity `< 0.55` (excluded by SQL), `= 0.55` and `> 0.55` handling, safe `"n/a"` formatting for missing `similarity`, defensive `is_active !== false` chunk filtering, and empty RAG behavior (`deterministic fallback` without policy context; `policy-only` Gemini response with `sources: []` and `grounded: false` when policy context exists; safe fallback on empty/failed policy lookup).

## 11. Embedding Validation Results (Mocked)

- Verified `gemini-embedding-001`, `RETRIEVAL_QUERY`, `outputDimensionality: 768`, and L2 unit-norm normalization (`||v|| ≈ 1`).
- Confirmed invalid lengths (`767`, `769`, `[]`), `NaN`, `Infinity`, non-numeric strings, zero-norm vectors, missing keys, and malformed JSON abort with HTTP `503` before any Supabase RPC or Gemini generation call.

## 12. Gemini Failure-Handling Results (Mocked)

- Verified HTTP `400`/`401`/`403`/`500` map safely to `503`, HTTP `429` maps to `429 RATE_LIMITED`, empty candidates / blank text return `503` (never a false `200`), and thrown network errors return generic `500 INTERNAL_ERROR` with scrubbed server logs and zero API keys or stack traces exposed.

## 13. Prompt-Injection Test Results (Mocked Defense in Depth)

- Tested adversarial directives inside user questions, retrieved RAG chunks, and synthetic policy fields attempting delimiter breakout, prompt disclosure, key leakage, and fabricated official claims. Confirmed `neutralizeDelimiters()` converted `<`/`>` to `‹`/`›` across all three blocks and `systemInstruction` marked blocks as untrusted data.
- **Limitation:** Prompt-injection resistance is defense in depth, not a mathematical guarantee; model compliance under live LLM execution remains dependent on Gemini model behavior (**NOT VERIFIED** live).

## 14. Language Test Results (Mocked)

- Tested all English, Hindi (Devanagari), Hinglish, and unrelated queries across general vs. policy-specific intents. Policy queries triggered `userClient.from("policies")`; general/unrelated queries did not touch DB tables; Hindi queries selected the Hindi `systemInstruction`.

## 15. Timeout & Resource-Limit Results (Mocked)

- Verified stage timeout constants (`authAndPolicyContext: 3000`, `queryEmbedding: 6000`, `vectorRetrieval: 3000`, `geminiGeneration: 12000`, `processingOverhead: 2000`, `totalBudget: 26000`).
- Verified deterministic timeouts for Auth (`503`), Policy lookup (graceful degradation to `status="unavailable"`), Retrieval (`503 RETRIEVAL_TIMEOUT`), Generation (`503` + `AbortSignal` triggered on `fetchImpl`), controlled clock total-budget exhaustion (`503 GENERATION_TIMEOUT`), and streamed oversized body cancellation (`reader.cancel()`).
- **Limitation:** `runWithTimeout` uses `Promise.race` for Supabase client queries without passing an `AbortSignal` to `.select()`/`.rpc()`, so an in-flight PostgreSQL statement is not actively cancelled on the database server when the Edge Function stops awaiting it.

## 16. Test Quality Observations

- All 27 total test cases across 3 test suites (`test-mitra-edge-function.mjs`: 9, `test-rag-ingestion.mjs`: 11, `test-milestone4-4-verification.mjs`: 7) are deterministic, seed-fixed, order-independent, clean up temporary directories, perform zero live network or DB calls, and use mocked responses aligned with real API schemas.

## 17. Confirmed Defects

- **None** (0 Category 1 defects found in production code during Mission 4.4 verification).

## 18. Fixes Made

- No production code was modified (`handler.ts`, `index.ts`, `ingest-rag-docs.mjs` already satisfied all audited criteria cleanly).
- Added [scripts/test-milestone4-4-verification.mjs](file:///c:/PROJECTS/LIC%20APP/scripts/test-milestone4-4-verification.mjs) (7 deep security/RAG verification test groups) and this verification report.

## 19. Remaining Risks & Category 4 Observations

1. **Supabase query `AbortSignal` propagation (Category 4):** Only Gemini HTTP `fetchImpl` receives `AbortSignal`; Supabase `.select()`/`.rpc()` timeouts stop awaiting in JS without cancelling server-side SQL execution.
2. **Client-supplied unexpected JSON keys (Category 4):** Extra keys like `match_threshold` or `policies` are safely ignored rather than returning `400`.
3. **LLM prompt-injection & policy accuracy boundaries (Category 2/4):** Model adherence to `systemInstruction` and factual quality with real `gemini-3.8-flash` / `gemini-embedding-001` requires live evaluation once approved.

## 20. Environment Limitations

- **Real PostgreSQL / Migration `0005` / Remote RLS:** Not executed (local verification only; remote DB untouched).
- **Live Gemini API (`gemini-embedding-001`, `gemini-3.8-flash`):** Not executed (held per strict local-only policy; no live API key used).
- **Remote Edge Function Deployment:** Not executed.

## 21. Exact Commands Executed (Phase K)

- `node --check scripts/test-mitra-edge-function.mjs`
- `node --check scripts/test-milestone4-4-verification.mjs`
- `node --check scripts/ingest-rag-docs.mjs`
- `node --check scripts/test-rag-ingestion.mjs`
- `node --test scripts/test-mitra-edge-function.mjs` (9/9 PASS)
- `node --test scripts/test-rag-ingestion.mjs` (11/11 PASS)
- `node --test scripts/test-milestone4-4-verification.mjs` (7/7 PASS)
- `node scripts/ingest-rag-docs.mjs --dry-run` (PASS: 10 docs, 19 chunks)
- `deno check supabase/functions/mitra/index.ts` (PASS, Deno 2.9.8)
- SQL static balance/clause check, secret scan, static security check, and `git diff --name-only` protected-file check.

## 22. Final PASS / FAIL / NOT VERIFIED Summary

- **Mocked & Static Verification:** All local Node syntax checks, Deno 2.9.8 typecheck, secret scan, SQL static checks, protected-file checks, dry-run ingestion, and all 27 unit/security test groups (**9** Mission 4.3 + **11** Mission 4.2 + **7** Mission 4.4) **PASSED** with 0 failures.
- **Live Integration (Remote Supabase, PostgreSQL RLS, Migration `0005`, Live Gemini):** **NOT VERIFIED** pending explicit deployment and testing approval.
