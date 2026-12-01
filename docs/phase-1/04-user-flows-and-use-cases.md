# MyLIC — User Flows & Use Cases

> **Scope Note:** Flows marked **(Planned Supporting Flow)** are absent from [DESIGN.html](../../DESIGN.html) because it opens directly into an authenticated view, but they are required by the Supabase Auth and RLS architecture in [MyLIC_30_Day_Build_Plan (1).pdf](../../MyLIC_30_Day_Build_Plan%20(1).pdf).

---

## 1. End-to-End Navigation Overview

```mermaid
flowchart TD
    Splash["Splash Screen (Auto-check Auth Session)"] -->|"No active session"| Login["Login Screen (Planned Supporting Flow)"]
    Login <-->|"Switch link"| Register["Register Screen (Planned Supporting Flow)"]
    Splash -->|"Valid session"| Tabs["5-Tab App Shell"]
    Login -->|"Sign in success"| Tabs
    Register -->|"Sign up + profile init"| Tabs

    Tabs --> Home["Tab 1: Home"]
    Tabs --> Plans["Tab 2: Plans"]
    Tabs --> Mitra["Tab 3: Mitra AI"]
    Tabs --> Policies["Tab 4: Policies"]
    Tabs --> Profile["Tab 5: Profile"]

    Home -->|"Tap Popular Plan"| PlanSheet["Plan Detail Sheet + Estimator"]
    Plans -->|"Tap Plan Card"| PlanSheet
    PlanSheet -->|"Tap Ask Mitra"| Mitra
    Home -->|"Tap Mitra Insight"| Mitra
    Policies -->|"Tap Explain"| Mitra
    Home -->|"Tap Pay / e-Service Pay"| PaySheet["Demo / Test Payment Sheet"]
    Policies -->|"Tap Pay"| PaySheet
    Policies -->|"Tap Receipt"| ReceiptSheet["Sample Demo Receipt Sheet"]
    Profile -->|"Tap Nominees"| NomineeSheet["Nominees CRUD Sheet"]
    Profile -->|"Tap Log out"| Login
```

---

## 2. Detailed User Flows

### Flow 1 — First Launch, Registration & Login *(Planned Supporting Flow)* (`FR-001`–`FR-004`)
1. User launches app → **Splash Screen** displays logo, Sanskrit motto, and academic prototype subtitle while checking `supabase.auth.getSession()`.
2. If no session exists, navigate to **Login**.
3. **New User:** Taps `Create Account` → enters Full Name, Email, Password → taps `Create Account` → Supabase Auth registers user, server-side DB trigger/function creates `profiles` row and **automatically seeds 3 synthetic demo policies and 2 synthetic nominees** → enters **Home**.
4. **Returning User:** Enters Email + Password → taps `Sign In` → enters **Home**.
5. *Error path:* Invalid credentials or network failure displays inline alert (`"Invalid email or password"` / `"Network error, try again"`).

### Flow 2 — Home Dashboard to Plan Discovery (`FR-005`–`FR-008`)
1. User lands on **Home** showing personalized greeting, summed demo cover, active policy count, and dynamically calculated due countdown (`"Premium due in X days"`).
2. User either taps **See all** next to `Popular plans` (switches to **Plans** tab) OR taps a horizontal `Popular plans` card (opens **Plan Detail Sheet** directly).
3. User can also tap `Policy Status` in the `e-Services` grid to jump directly to **Policies**.

### Flow 3 — Search & Category Filter to Plan Details & Estimator (`FR-009`–`FR-012`)
1. On **Plans**, app loads the 8 seeded plans from Supabase (`plans` table).
2. User types a query (e.g., `"Umang"` or `"954"`) and/or selects a category pill (`Term`, `Endowment`, etc.). List filters immediately.
3. If zero plans match, empty state appears with `"Try asking Mitra AI"` shortcut.
4. User taps a plan card → **Plan Detail Sheet** slides up showing eligibility ages, term, key benefits, and verification/source note.
5. If plan has `demo_rate > 0`, user adjusts `Age` and `Sum Assured` sliders → estimated annual premium updates live with **`Illustrative academic calculation — not an official LIC premium quotation`**.

### Flow 4 — Plan Details to Mitra AI Question (`FR-013`, `FR-019`)
1. Inside **Plan Detail Sheet**, user taps **Ask Mitra**.
2. Sheet closes automatically, navigation switches to **Mitra AI** tab, and `"Tell me about <Plan Name>"` is auto-submitted as a user message.
3. Typing dots appear while the `mitra` Edge Function calls Gemini with plan context and returns a clear explanation.

### Flow 5 — Mitra AI Chat Flow (`FR-018`–`FR-022`)

```mermaid
sequenceDiagram
    actor User
    participant App as "Mitra AI Screen (Expo)"
    participant EF as "Supabase Edge Function: mitra"
    participant DB as "Supabase Postgres (RLS)"
    participant LLM as "Gemini API (Server-side)"

    User->>App: Types question or taps suggestion chip
    App->>App: Append user bubble + show typing dots
    App->>EF: POST /functions/v1/mitra (Bearer JWT + message)
    EF->>DB: Verify auth.uid() & fetch user demo policies + plan rows
    DB-->>EF: User-scoped policies & sample plans
    EF->>LLM: Send system guardrails + grounded context + user prompt
    LLM-->>EF: Grounded response (no fabricated rates/promises)
    EF-->>App: JSON reply (optional DB turn save if enabled)
    App->>App: Hide typing dots + render AI bubble
```

### Flow 6 — Authenticated User to My Policies (`FR-014`, `FR-016`, `FR-017`)
1. User taps **Policies** tab.
2. App queries `policies` table using user's JWT; Supabase RLS returns only rows where `user_id = auth.uid()`.
3. User reviews each policy card's status (`Due soon` / `In force`), sum assured, premium mode, next due date, and `paid/total` progress bar.
4. Tapping a card body opens the **Policy Detail Sheet**; tapping **Explain** routes to **Mitra AI** with `"Explain my <Plan Name> policy"`.
5. *(Could-have)* Tapping `Add existing policy` opens a simulated form to insert a synthetic demo policy row.

### Flow 7 — Sample Receipt & Premium Payment Demonstration (`FR-015`, `FR-023`, `FR-024`)
1. **Receipt:** User taps `Receipt` on any policy card → **Sample Demo Receipt Sheet** renders synthetic receipt number, policy number, last premium amount, and prominent `"Academic Prototype Sample Receipt"` banner.
2. **Payment:** User taps `Pay with UPI` on **Home** or `Pay` on **Policies**:
   - **Primary Flow — Server-Validated Simulated Demo Payment (`FR-024`):** App generates a per-attempt `idempotency_key` and calls `pay` Edge Function (`mode = 'simulate_demo'`). Server verifies JWT (`auth.uid()`), policy ownership, authoritative DB `premium_amount` & `INR` currency, and checks against duplicate requests before recording a `payments` row and incrementing `premiums_paid`.
   - **Optional Flow — Razorpay Test Mode (`FR-023`, only if time permits):** `pay` creates a Razorpay test-mode order (`INR`), verifies test signature & `order_id` server-side, and enforces the same ownership, amount, and duplicate-request checks before updating `payments` and `policies`. Clients can never write `payments` or `premiums_paid` directly.

### Flow 8 — Profile, Nominees & Placeholder Settings (`FR-026`–`FR-030`)
1. User taps **Profile** tab → views identity card and settings list.
2. Tapping **Nominees** opens the **Nominees Sheet** → user can view existing demo nominees, add a nominee (with total share ≤ 100% check), edit, or delete (with confirmation).
3. Tapping **Language** switches preferred language (`English` / `हिंदी`) in `profiles`.
4. Tapping **KYC & documents**, **Biometric login**, **Help & grievance**, or **Find an agent / branch** opens an honest **Prototype Scope Modal** explaining the real-world service and stating it is simulated/not connected in this academic demo.

### Flow 9 — Logout Flow *(Planned Supporting Flow)* (`FR-003`)
1. User taps **Log out** at the bottom of **Profile**.
2. Confirmation dialog asks `"Log out of MyLIC?"`.
3. User confirms → `supabase.auth.signOut()` clears local session & cached user state → app navigates back to **Login**.

---

## 3. Use-Case Summary Table

| UC ID | Use Case | Actor | Precondition | Main Steps | Alternative / Error Steps | Outcome | Linked FRs |
|---|---|---|---|---|---|---|---|
| **UC-01** | Register & Sign In | Demo User | App installed; network active | Open app → Register/Login with email & password → Verify session | Invalid email/password → inline error; network down → retry prompt | User authenticated & lands on `Home` | FR-001, FR-002 |
| **UC-02** | View Dashboard & Due Countdown | Auth User | Logged in; `policies` seeded | View `Home` hero → read dynamic total cover & due countdown → tap `e-Services` or `Popular plans` | 0 policies → empty due card prompting to explore plans | User sees accurate demo summary | FR-005–008 |
| **UC-03** | Search & Filter Plans | Auth User | Logged in; 8 `plans` seeded | Open `Plans` → type query / select category pill → review filtered list | 0 matches → `"No plans match. Try asking Mitra AI."` | Filtered sample plans displayed | FR-009, FR-010 |
| **UC-04** | Inspect Plan & Estimate Premium | Auth User | Plan exists in `plans` | Tap plan card → review benefits & verification note → adjust Age/SA sliders | `demo_rate == 0` (`Shanti`/`Index Plus`) → estimator hidden; `Buy now` → demo notice | Illustrative academic calculation displayed | FR-011, FR-012 |
| **UC-05** | Ask Mitra from Plan or Policy | Auth User | Logged in | Tap `Ask Mitra` (Plan Sheet) or `Explain` (Policy Card) → auto-switch to `Mitra AI` & submit | Edge Function timeout → retry bubble shown | Grounded explanation generated | FR-013, FR-015, FR-019 |
| **UC-06** | Chat with Mitra AI | Auth User | Logged in; `mitra` function deployed | Open `Mitra AI` → tap chip or type question → Edge Function queries DB + Gemini → display reply | Quota exceeded / offline → graceful error + retry; unknown fact → AI declines to invent | Safe, context-aware AI answer shown | FR-018–020, FR-022 |
| **UC-07** | View Policies & Sample Receipt | Auth User | Logged in; RLS active | Open `Policies` → inspect cards & progress bar → tap `Receipt` | 0 policies → empty state; offline → cached/error retry | User sees only own demo policies & sample receipt | FR-014–016 |
| **UC-08** | Complete Server-Validated Demo Payment | Auth User | Logged in; due policy exists | Tap `Pay` → review demo amount banner → `pay` Edge Function validates ownership, DB amount, `INR`, and idempotency (`simulate_demo` first; optional Razorpay test mode) | User cancels → policy unchanged; duplicate/forged request → rejected by server | `payments` logged & `premiums_paid` updated server-side | FR-023, FR-024 |
| **UC-09** | Manage Demo Nominees | Auth User | Logged in | Open `Profile` → `Nominees` → Add/Edit/Delete nominee (share ≤ 100%) | Share exceeds 100% → validation error blocked before save | Demo `nominees` updated in Supabase | FR-027 |
| **UC-10** | Log Out Safely | Auth User | Logged in | Open `Profile` → tap `Log out` → confirm dialog | Cancel dialog → remain on `Profile` | Session cleared; user returned to `Login` | FR-003 |
