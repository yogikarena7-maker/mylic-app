# MyLIC — Environment Variables & Secrets Guide

> **Golden Rule:** Never place `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `RAZORPAY_KEY_SECRET` in `.env`, `app.json`, or any mobile client JavaScript file.

---

## 1. Mobile App Variables (`.env`)

Expo automatically exposes variables prefixed with `EXPO_PUBLIC_` to the mobile bundle. Only **public/client-safe** Supabase config belongs here:

| Variable Name | Required? | Safe in Client? | Purpose |
|---|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Yes (for Milestone 2+) | Yes | Your Supabase project API URL (`https://<project-ref>.supabase.co`). |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Yes (for Milestone 2+) | Yes (protected by RLS) | Your Supabase `anon` / publishable public key. |

### How to Supply Supabase Credentials
1. Open your Supabase Cloud Dashboard → **Project Settings** → **API** (or **Data API** / **API Keys**).
2. Copy the **Project URL** and the **anon public** (or publishable) key.
3. Paste them into your local `.env` file at the project root:
   ```ini
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   ```
4. Restart the Expo dev server (`npx.cmd expo start -c`) so Metro reloads `.env`.

### Safe Placeholder Behaviour (Milestone 1)
In `src/lib/supabase.js`, if `.env` still holds placeholder values, `isSupabaseConfigured` evaluates to `false` and `supabase` stays `null` instead of crashing the app. The welcome screen displays `Placeholder (.env pending keys)`.

---

## 2. Server-Side Secrets (Future Milestones — Edge Functions Only)

These secrets must **never** exist in `.env` on the mobile side. They will be configured later via `supabase secrets set` strictly inside Supabase Edge Functions (`mitra` and `pay`):

| Secret Name | Target Edge Function / Script | Milestone |
|---|---|---|
| `SUPABASE_URL` | `mitra` (auto-injected in Supabase Edge Runtime) / `scripts/ingest-rag-docs.mjs` | Milestone 4 |
| `SUPABASE_ANON_KEY` | `mitra` (auto-injected; used with caller JWT for RLS queries) | Milestone 4 |
| `SUPABASE_SERVICE_ROLE_KEY` | `pay` / `mitra` (RAG RPC only) / `scripts/ingest-rag-docs.mjs` (shell-only) | Milestone 4+ |
| `GEMINI_API_KEY` | `mitra` (`supabase secrets set GEMINI_API_KEY=...`) / `scripts/ingest-rag-docs.mjs` (shell-only) | Milestone 4 |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | `pay` *(optional test mode only)* | Milestone 4 |

See [`docs/development/mitra-edge-function.md`](mitra-edge-function.md) for the full `mitra` Edge Function contract, security controls, timeout budget, and deployment prerequisites.

---

## 3. Local RAG Ingestion Script (`scripts/ingest-rag-docs.mjs`)

- For `--dry-run`, no secrets or network calls are required:
  ```bash
  node scripts/ingest-rag-docs.mjs --dry-run
  ```
- For future approved live ingestion into Supabase `rag_documents` / `rag_chunks`, supply `GEMINI_API_KEY`, `SUPABASE_URL` (or `EXPO_PUBLIC_SUPABASE_URL`), and `SUPABASE_SERVICE_ROLE_KEY` **only** via temporary shell environment variables—never write `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` into `.env`, `app.json`, or source files.

---

## 4. Git Protection Checklist

- `.gitignore` explicitly excludes `.env` and `.env.*` while allowing `!.env.example`.
- Before every commit, run `git status` to verify `.env` never appears as staged or untracked.
