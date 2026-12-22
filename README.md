# MyLIC — Full-Stack Policyholder App, Mitra AI & Admin Portal

> **Academic Full-Stack Prototype** — A redesigned, end-to-end insurance policyholder mobile experience powered by **Expo (React Native)**, **Supabase (PostgreSQL + RLS + Edge Functions)**, **Gemini RAG**, and a **React Admin Web Portal**.  
> Not affiliated with or endorsed by Life Insurance Corporation of India (LIC). All payments run in **`simulated_demo`** mode only.

[![Interactive UI Prototype](https://img.shields.io/badge/UI%20Prototype-Live%20on%20Vercel-1b2150?style=flat-square&logo=vercel&logoColor=white)](https://design-for-licmax.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

---

## Architecture Overview

| Layer | Folder | Technology | Highlights |
| --- | --- | --- | --- |
| **Mobile App** | `src/` | Expo SDK 58, React Native `0.88`, React `19`, NativeWind, Reanimated | Policyholder Auth, Home, Policies, Plans, Mitra AI chat, Profile, i18n (`Mukta` font) |
| **Mitra AI (RAG)** | `supabase/functions/mitra/` | Deno Edge Function, `gemini-3.5-flash-lite`, `gemini-embedding-001` | 768-dim vector retrieval (`match_threshold: 0.55`, `match_count: 4`), stage timeouts (`26s` budget), policy-aware context |
| **Demo Payments** | `supabase/functions/pay/` | Deno Edge Function, PostgreSQL atomic RPC | JWT-authenticated `simulated_demo` INR payments, server-side policy ownership verification, idempotency keys |
| **Database & Security** | `supabase/migrations/`, `supabase/tests/` | Supabase PostgreSQL, Row Level Security (RLS), Admin RBAC | 7 ordered SQL migrations + automated SQL security & RAG verification suites |
| **Admin Web Portal** | `admin-web/` | React 19, Vite 6, React Router 7, Tailwind CSS | Overview, Customers & Policies, Payments, Plans, RAG Knowledge Base, Audit Logs, RBAC `ProtectedRoute` |

---

## Core Features

- **Authentication & Session Persistence:** Supabase Auth (`Welcome`, `Login`, `SignUp`, `ForgotPassword`) with RLS-scoped access and synthetic demo policy provisioning.
- **Mitra AI Assistant (RAG):** Grounds responses in a curated knowledge base (`docs/rag-corpus/`) and the signed-in user's policy context via `gemini-embedding-001` + `gemini-3.5-flash-lite`.
- **Hardened Server-Verified Demo Payments:** Rejects untrusted client amounts/status/reference overrides; commits payments atomically through `record_verified_demo_payment`.
- **Admin Dashboard (`admin-web/`):** Role-based management console covering policyholders, plans, payments, RAG document ingestion, and audit trails.
- **Interactive UI Redesign Companion:** Explore the standalone browser UI/UX prototype at [design-for-licmax.vercel.app](https://design-for-licmax.vercel.app) ([source repo](https://github.com/yogikarena7-maker/design-for-lic_max)).

---

## Project Structure

```text
├── App.js / app.json / eas.json   # Expo SDK 58 entry & EAS config
├── src/
│   ├── components/                # Shared UI components
│   ├── context/                   # Auth & session providers
│   ├── hooks/ i18n/ lib/ theme/   # Localization, Supabase client, design tokens
│   ├── navigation/ screens/       # Mobile screens (Home, Policies, Plans, Mitra, Profile)
│   └── services/ utils/           # API helpers & formatters
├── admin-web/                     # React 19 + Vite Admin RBAC portal
├── supabase/
│   ├── functions/mitra/           # Gemini RAG Edge Function
│   ├── functions/pay/             # Server-verified demo payment Edge Function
│   ├── migrations/                # 7 ordered PostgreSQL schema/RLS/RBAC migrations
│   └── tests/                     # SQL security verification scripts
├── scripts/                       # Ingestion & verification runners (.mjs)
└── docs/                          # Architecture, RAG corpus, QA & security reports
```

---

## Getting Started

### 1. Mobile App (Expo)
Copy `.env.example` to `.env` with your **public** Supabase URL and anon key (never place `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in client `.env` files):

```bash
npm install
npx expo start
```

### 2. Admin Web Portal
Copy `admin-web/.env.example` to `admin-web/.env`:

```bash
cd admin-web
npm install
npm run dev
```

### 3. Supabase Backend
Apply migrations in `supabase/migrations/` in chronological order, set Edge Function secrets (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) inside Supabase Dashboard / CLI, and deploy `mitra` and `pay` functions.

---

## Security & Verification

Verification scripts and milestone security reports live under `scripts/` and `docs/`:
- `scripts/test-milestone2-rls.mjs` & `supabase/tests/milestone2_security_checks.sql`
- `scripts/test-mitra-edge-function.mjs` & `scripts/test-pay-edge-function.mjs`
- `scripts/test-mission5-4-admin.mjs` & `docs/mission-5.4*`

---

## License

Released under the [MIT License](LICENSE).
