# MyLIC Milestone 4.3 — Mitra AI Supabase Edge Function

**Source files:**
- Entry point (Deno Edge Runtime): `supabase/functions/mitra/index.ts`
- Core TypeScript handler: `supabase/functions/mitra/handler.ts`
- Mocked unit test suite: `scripts/test-mitra-edge-function.mjs`

---

## 1. Purpose

The `mitra` Edge Function securely powers the **Mitra AI** assistant for the MyLIC academic prototype using:
- **Supabase Auth JWT verification**
- **Google Gemini query embedding** (`gemini-embedding-001`, `RETRIEVAL_QUERY`, 768 dimensions, L2-normalized)
- **PostgreSQL + pgvector retrieval** (`public.match_knowledge_chunks` via `service_role`)
- **Google Gemini response generation** (`gemini-3.5-flash-lite`, updated from `gemini-3.8-flash` during Mission 4.6 after `gemini-3.8-flash` returned live `503 UNAVAILABLE` high-demand errors)
- **Optional minimized policy summary** fetched exclusively through the authenticated user's RLS-protected `userClient` (`public.policies`)

Chat history remains in mobile client memory only (no chat-history table).

---

## 2. Environment Variables (Edge Function Runtime)

Set secrets strictly in Supabase Edge Functions (never in `.env`, `.env.example`, or mobile JS):

| Variable | Provisioning | Usage |
|---|---|---|
| `SUPABASE_URL` | Auto-injected by Supabase Edge Runtime | Project API URL for `userClient` and `serviceClient`. |
| `SUPABASE_ANON_KEY` | Auto-injected by Supabase Edge Runtime | Anon key paired with caller's `Authorization` header for `userClient` (`auth.getUser` + RLS policy read). |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto-injected / server secret | Used **only** by `serviceClient` to call restricted `public.match_knowledge_chunks` RPC. |
| `GEMINI_API_KEY` | User-configured via `supabase secrets set` | Server-side auth (`x-goog-api-key` header) for `gemini-embedding-001` and `gemini-3.5-flash-lite`. |

Never ask users to paste secret keys into chat or store them in Git.

---

## 3. Request & Response Contract

### Request (`POST /functions/v1/mitra`)
Headers:
- `Authorization: Bearer <supabase_user_access_token>` (required)
- `Content-Type: application/json`

Body:
```json
{
  "message": "What is the grace period for my policy?",
  "language": "en"
}
```
- `message`: required trimmed non-empty string, `1..2000` characters.
- `language`: optional `"en"` or `"hi"` (auto-detects Devanagari script when omitted).
- Any client-supplied `user_id` is ignored (`auth.uid()` from verified JWT is always used).
- Forbidden override keys (`embedding`, `embeddings`, `query`, `sql`, `sources`, `documents`, `chunks`, `systemPrompt`, `model`, `generationConfig`, `temperature`) are rejected with `400`.

*Mobile integration note:* Completed in Mission 4.5 — `src/screens/MitraScreen.js` calls `askMitraAssistant()` in `src/services/mitraService.js`, which invokes `supabase.functions.invoke("mitra", { body: { message, language } })` using the authenticated session.

### Success Response (`200 OK`)
```json
{
  "success": true,
  "answer": "Grounded response text from Gemini...",
  "sources": [
    {
      "title": "Premium Grace Period, Policy Lapse, and Revival Rules",
      "source_url": "https://policyholder.gov.in/web/guest/life-insurance",
      "language": "en",
      "category": "insurance_concept",
      "verification_status": "Verified Public Concept (IRDAI Policyholder Education)"
    }
  ],
  "grounded": true
}
```
- If `public.match_knowledge_chunks` returns zero active matches, `grounded` is `false`, `sources` is `[]`, and an honest fallback response is returned without fabricating citations.

### Error Response (`4xx` / `5xx`)
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Valid authenticated user session is required."
  }
}
```
Status codes: `400` invalid input/override, `401` missing/invalid JWT, `403` forbidden session, `405` non-POST method, `429` Gemini rate/quota limit, `503` missing/unavailable dependency or timeout (`RAG_NOT_READY`, `EMBEDDING_TIMEOUT`, `GENERATION_TIMEOUT`, etc.), `500` unexpected internal error.

---

## 4. Architecture, Security & Timeout Budget

```
Mobile Client (Bearer JWT + { message })
  │
  ▼
1. Auth & Input Validation (STAGE: 3,000 ms shared w/ policy lookup)
   └─ userClient.auth.getUser(jwt) -> verifiedUser.id
   └─ If policy-specific intent: userClient RLS SELECT on public.policies (anonymized summary only)
  │
  ▼
2. Gemini Query Embedding (STAGE: 6,000 ms)
   └─ gemini-embedding-001 (RETRIEVAL_QUERY, 768 dims, L2 unit-normalized)
  │
  ▼
3. Supabase pgvector Retrieval (STAGE: 3,000 ms)
   └─ serviceClient.rpc("match_knowledge_chunks", { query_embedding, match_threshold: 0.55, match_count: 4 })
  │
  ▼
4. Gemini Grounded Generation (STAGE: 12,000 ms; 2,000 ms overhead within 26,000 ms budget)
   └─ gemini-3.5-flash-lite with hardened systemInstruction & delimiter-neutralized untrusted data
  │
  ▼
JSON Response ({ success, answer, sources, grounded })
```

### Privacy & Prompt-Injection Safeguards
- Never fetches or transmits `profiles` (names, emails, customer codes), `nominees`, `payments`, `synthetic_policy_no`, row IDs, user IDs, or JWTs to Gemini.
- Policy context is queried **only** via the RLS-protected `userClient` when the user question references their policy/premium/due date.
- `neutralizeDelimiters()` escapes `<`/`>` characters inside untrusted questions, chunks, and serialized JSON so XML delimiters cannot be broken, while `systemInstruction` treats all blocks strictly as untrusted reference data.
- Secrets are redacted from error logs and never returned in HTTP error bodies.

---

## 5. Local Testing & Live Deployment Status

### Local Verification
```bash
node --test scripts/test-mitra-edge-function.mjs
deno check supabase/functions/mitra/index.ts
```

### Live Deployment Status (Completed in Mission 4.6)
1. Migration `202612010005_rag_knowledge_base.sql` pushed to production (`ytkagcuobuatypecrxuh`) and `supabase/tests/milestone4_rag_security_checks.sql` passed live (`exit 0`).
2. Live corpus ingestion (`scripts/ingest-rag-docs.mjs`) completed: `10` active documents and `19` chunks verified in PostgreSQL.
3. `GEMINI_API_KEY` configured via `supabase secrets set`.
4. Edge Function `mitra` deployed (`v4`, `ACTIVE`, `verify_jwt: true`) with `gemini-3.5-flash-lite` + `gemini-embedding-001`; unauthenticated `POST` verified returning HTTP `401`, and live Android E2E testing performed.

### Known Limitations
- Chat history remains in-memory on the mobile client (intentional per Milestone 4 architecture).
- Live Gemini generation quality and quota availability depend on Google Gemini Developer API capacity.
