# MyLIC — Technical Architecture Specification

> **Stack Baseline:** Strictly aligned with [MyLIC_30_Day_Build_Plan (1).pdf](../../MyLIC_30_Day_Build_Plan%20(1).pdf).  
> **Critical Boundary:** MyLIC has **no live connection to LIC of India APIs or internal insurer systems**. All customer, policy, nominee, and payment records are synthetic demonstration data stored in Supabase.

---

## 1. Architecture Overview

MyLIC uses a lean, two-tier serverless cloud architecture designed for a single student developer:
- **Client Tier (Android App):** React Native + Expo (Expo Go for daily testing on the developer's Android phone; Expo EAS Cloud Build for the final Day 28 `.apk`). Styled with NativeWind (reusing Tailwind classes from `DESIGN.html`).
- **Backend Tier (Supabase Free Cloud Project):**
  - **Supabase Auth:** Email/password authentication issuing JWTs.
  - **Supabase PostgreSQL + RLS:** Relational storage for synthetic user data and sample plans, protected by strict Row Level Security (`auth.uid()`). Payment-sensitive columns (`policies.premiums_paid`, `status`, `next_due_date`) and `payments` writes are locked against direct client tampering.
  - **Supabase Edge Functions (Deno / TypeScript):** Exactly **two** lightweight server functions (`mitra` and `pay`) so API keys and service-role secrets never touch the mobile client.
- **External APIs (Server-Side Only):**
  - **Gemini API:** Called strictly from the `mitra` Edge Function.
  - **Razorpay Test Mode *(Optional — only if time permits)*:** Called strictly from the `pay` Edge Function using sandbox keys (zero real money).

No separate backend (e.g., NestJS, Express, Python FastAPI), admin web dashboard, or Docker setup is included. `pgvector` is **confirmed deferred**.

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
    subgraph Phone["Android Device (Expo Go / EAS APK)"]
        UI["React Native + Expo UI (NativeWind + Mukta)"]
        AuthClient["Supabase JS Auth Client (JWT Storage)"]
    end

    subgraph Supabase["Supabase Cloud (Free Tier)"]
        Auth["Supabase Auth"]
        PG["PostgreSQL + Tightened RLS + Payment RPC"]
        Vec["pgvector Extension (Deferred)"]
        EFMitra["Edge Function: mitra (TypeScript)"]
        EFPay["Edge Function: pay (TypeScript - Simulated + Optional Razorpay)"]
    end

    subgraph External["External APIs (Server-Side Secrets Only)"]
        Gemini["Google Gemini API"]
        RZP["Razorpay Test Sandbox (Optional)"]
    end

    UI --> AuthClient
    AuthClient -->|"Sign Up / Login / JWT"| Auth
    UI -->|"Read-Only Policies/Payments/Plans + Nominee CRUD"| PG
    UI -->|"POST + User JWT"| EFMitra
    UI -->|"POST + User JWT + idempotency_key"| EFPay

    EFMitra -->|"Verify JWT & Read Plans + User Policies"| PG
    EFMitra -.->|"Deferred"| Vec
    EFMitra -->|"Server-side API Key"| Gemini

    EFPay -.->|"Optional Test Order/Verify"| RZP
    EFPay -->|"Server-Validated Atomic Payment + Policy Update"| PG
```

---

## 3. Recommended Language Decision (Section 5.1)

| Component | Confirmed Language | Rationale |
|---|---|---|
| **Mobile App (`React Native + Expo`)** | **JavaScript (ES2022+)** *(Confirmed)* | Endorsed by the Build Plan PDF (*"Plain JS is fine for an internship project."*). Avoids TypeScript type-config overhead with NativeWind/Expo navigation for a single BCA student at 3–4 hrs/day and keeps code concise for viva explanation. |
| **Supabase Edge Functions (`mitra`, `pay`)** | **TypeScript** *(Confirmed)* | Native runtime requirement for Supabase Edge Functions (Deno). Both functions are small (~80–150 lines each), keeping TypeScript clean and manageable here. |

---

## 4. Supabase Edge Functions Responsibilities

### 4.1 `mitra` Edge Function (Must-Have)
- **Purpose:** Power the **Mitra AI** chat screen securely without exposing the Gemini API key on the phone.
- **Responsibilities:**
  1. Validate the caller's Supabase `Authorization: Bearer <JWT>` header and extract `auth.uid()`. Reject unauthenticated requests (`401`).
  2. Validate input (`message` length ≤ 1,000 chars, optional `language` preference `en` | `hi`).
  3. Fetch context from Postgres using the caller's scoped access (or verified `user_id` filter):
     - All 8 sample `plans` rows directly from PostgreSQL (`pgvector` is **deferred**).
     - Only the signed-in user's own `policies` rows (`user_id = auth.uid()`).
  4. Construct a strict **System Prompt** enforcing AI safety guardrails (`FR-020`):
     - Answer in plain English (or Hindi/Hinglish if requested).
     - Base plan facts strictly on provided database records; state clearly if a detail (e.g., exact official bonus rate or UIN) is unverified and advise checking `licindia.in` or an authorized agent.
     - Never impersonate an official LIC employee, claim live LIC server access, or reveal any other user's data.
  5. Call Gemini API using server-side `GEMINI_API_KEY` (optionally store the turn in `ai_messages` if `FR-022` is enabled), and return `{ reply, suggestedAction? }`.

### 4.2 `pay` Edge Function (Must-Have for Server-Validated Payments)
- **Purpose:** Enforce server-side authority for all demo payment updates—**simulated demo payment first (`FR-024`)**, plus **optional Razorpay test mode (`FR-023`)** only if time permits—so mobile clients can never forge `payments` rows or tamper with `policies.premiums_paid`.
- **Mandatory Server Validations (All Modes):**
  1. Authenticate caller's Supabase JWT (`auth.uid()`) and reject unauthenticated calls (`401`).
  2. Verify policy ownership in DB (`policies.user_id === auth.uid()`).
  3. Read authoritative `premium_amount` and enforce currency = `'INR'` from the server `policies` row (never trust client-supplied amount or currency).
  4. Enforce duplicate/replay protection via a unique `idempotency_key` (and unique `order_id` for Razorpay test mode) in `payments`.
  5. Execute atomic DB update (via server-side DB function / `SUPABASE_SERVICE_ROLE_KEY` strictly inside Edge Function): insert verified `payments` row and increment `policies.premiums_paid`, advance `next_due_date`, and update `status`.
- **Supported Modes:**
  - **Primary (`simulate_demo` — Built First):** Validates items 1–4 above and records `mode = 'simulated_demo'`.
  - **Optional (`create_order` & `verify_payment` — Razorpay Test Mode, Only if Time Permits):** Calls Razorpay Test Orders API (`INR`, test keys only), verifies `order_id` and HMAC-SHA256 signature with `RAZORPAY_KEY_SECRET`, then runs item 5 (`mode = 'razorpay_test'`).

---

## 5. High-Level Data Model (Conceptual Entities — No SQL DDL)

```mermaid
erDiagram
    PROFILES ||--o{ POLICIES : owns
    PROFILES ||--o{ NOMINEES : defines
    PROFILES ||--o{ PAYMENTS : makes
    PROFILES ||--o{ AI_MESSAGES : sends
    PLANS ||--o{ POLICIES : "referenced by (optional)"
    POLICIES ||--o{ PAYMENTS : "paid for"

    PROFILES {
        uuid id PK "Matches auth.users.id"
        string full_name
        string demo_customer_code
        string profile_badge_label "Default: Demo Profile"
        string preferred_language
        boolean reminders_enabled
        timestamp created_at
    }
    PLANS {
        string id PK "e.g. umang, anand"
        string plan_number "Sample number e.g. 945"
        string name
        string category
        string tag
        string summary
        numeric demo_rate "0 hides estimator"
        string min_age
        string max_age
        string term_label
        json perks
        string source_url
        date last_verified_at
    }
    POLICIES {
        uuid id PK
        uuid user_id FK "RLS owner"
        string plan_id FK "Nullable"
        string plan_name
        string synthetic_policy_no
        numeric sum_assured
        numeric premium_amount
        string payment_mode
        date next_due_date
        int premiums_paid
        int total_premiums
        string status
        boolean is_demo_data "Always true"
    }
    NOMINEES {
        uuid id PK
        uuid user_id FK "RLS owner"
        string full_name
        string relationship
        int share_percent "Sum <= 100"
    }
    PAYMENTS {
        uuid id PK
        uuid user_id FK "RLS owner"
        uuid policy_id FK
        numeric amount "Server-verified from policy"
        string currency "INR"
        string mode "simulated_demo | razorpay_test"
        string order_id "Unique nullable"
        string idempotency_key "Unique anti-duplicate"
        string reference_id
        string status
        timestamp paid_at
    }
    AI_MESSAGES {
        uuid id PK
        uuid user_id FK "RLS owner"
        string role "user | assistant"
        text content
        timestamp created_at
    }
```

---

## 6. Row Level Security (RLS) & Privacy Boundaries

| Table | RLS Enabled? | Client Read Policy | Client Write Policy (Tightened) | Server / Trigger Authority |
|---|---|---|---|---|
| `plans` | Yes | Any authenticated user (`true`) | **Denied** to clients | Seeded via SQL editor/admin. |
| `profiles` | Yes | `auth.uid() = id` | `auth.uid() = id` (name, language, reminder pref only) | Auto-created on signup via DB trigger. |
| `policies` | Yes | `auth.uid() = user_id` | **Denied for payment-sensitive fields** (`premiums_paid`, `status`, `next_due_date`, `premium_amount`, `sum_assured`) | Auto-seeds **3 synthetic policies** on signup via DB trigger; payment updates execute **only** via server-side `pay` Edge Function / atomic `SECURITY DEFINER` DB function. |
| `nominees` | Yes | `auth.uid() = user_id` | `auth.uid() = user_id` (CRUD own nominees; share ≤ 100% check) | Auto-seeds **2 synthetic nominees** on signup via DB trigger. |
| `payments` | Yes | `auth.uid() = user_id` | **Denied** (`INSERT`/`UPDATE`/`DELETE` blocked for clients to prevent forged payment-success rows) | Written **only** by `pay` Edge Function / atomic DB function after server validation. |
| `ai_messages` *(Optional)* | Yes | `auth.uid() = user_id` | `auth.uid() = user_id` (or `mitra` server insert) | Optional user chat history. |

**Additional Non-Negotiable Privacy & Secret Rules (`NFR-001`, `NFR-002`, `NFR-003`):**
- Never store or expose `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `RAZORPAY_KEY_SECRET` in mobile client code, Expo `.env`, or Git commits.
- Never store real Aadhaar, PAN, bank details, or real LIC policy numbers.
- If document upload were ever considered later, it would require a private Supabase Storage bucket with user-folder RLS (`storage.foldername(name)[1] = auth.uid()`). For this 30-day prototype, document upload is **out of scope** (`FR-029` uses informational demo UI).
- Do not log JWTs, passwords, or full identifiers in `console.log`.

---

## 7. Environment Variables & Secrets Inventory (Names Only)

| Variable Name | Location | Visibility | Purpose |
|---|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Mobile `.env` (gitignored) | Public client config | Supabase project endpoint |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Mobile `.env` (gitignored) | Public anon key (protected by RLS) | Client Auth & RLS-scoped DB access |
| `SUPABASE_URL` | Edge Function Secrets | Server-side | Auto-provided in Supabase Edge runtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Function Secrets *(only if needed)* | **Strictly Server-side** | Never placed in Expo `.env` or mobile code |
| `GEMINI_API_KEY` | Edge Function Secrets (`mitra`) | **Strictly Server-side** | Authenticates Gemini API calls |
| `RAZORPAY_KEY_ID` | Edge Function Secrets (`pay`) / Test config | Test public ID | Sandbox checkout initialization |
| `RAZORPAY_KEY_SECRET` | Edge Function Secrets (`pay`) | **Strictly Server-side** | Sandbox order creation & signature verification |

---

## 8. Error Handling & API Failure Behaviour

- **Supabase Auth / Network Failure:** Catch errors cleanly, preserve form inputs, display readable message (`"Unable to connect. Check internet and retry."`).
- **Gemini API Timeout / Quota (`429` / `5xx`):** `mitra` returns structured error JSON (`503`); app removes typing dots, shows an inline Mitra retry bubble (`"Mitra is temporarily busy. Tap to retry."`), and keeps chat history intact.
- **Razorpay Test Failure / Cancellation / Duplicate Submit:** If user cancels, sandbox fails, or a duplicate `idempotency_key` / `order_id` is detected, `pay` rejects duplicate mutation and `policies.premiums_paid` is unchanged (`"No duplicate demo payment applied"`).
- **Deferred / Optional Components Summary:**
  - `pgvector` embeddings on `plans` → **Confirmed Deferred**
  - Due-date local reminders (`expo-notifications`) → **Optional**
  - Chat history DB persistence (`ai_messages`) → **Optional**
  - Razorpay Test Mode in `pay` → **Optional** (simulated demo mode built first)
