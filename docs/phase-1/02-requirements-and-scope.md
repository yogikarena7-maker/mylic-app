# MyLIC — Requirements & Scope Specification

## 1. Scope & Prioritization Rules

Every requirement uses **MoSCoW** priority calibrated for **1 developer × 30 days (feature freeze Day 24)**:
- **Must-have (`M`)**: Core protected features + mandatory security/academic compliance. Cannot ship without these.
- **Should-have (`S`)**: Secondary enhancements (`Nominees` CRUD, `Policy Detail` sheet) plus optional features (`Razorpay test mode`, `pgvector` search, `Reminders`, `Chat persistence`) that must not delay core stability, testing, or documentation.
- **Could-have (`C`)**: Lightweight enhancements only if ahead of schedule before Day 24.
- **Won't-have (`W`)**: Explicitly out of scope for the 30-day prototype (prototype placeholders labelled clearly).

**Scope Priority & Cut Order (Protecting APK, Core Screens, Testing & Docs):**
1. **Confirmed Deferred:** `pgvector` semantic plan search (`FR-021`) — `mitra` reads the 8 `plans` rows directly from PostgreSQL.
2. **Optional / Cuttable if Behind Schedule:**
   - Due-date reminder notifications (`FR-025`)
   - Chat history DB persistence (`FR-022` — in-memory session chat is sufficient for core)
   - Razorpay test-mode flow (`FR-023` — simulated payment demonstration `FR-024` is built first and serves as the primary safe demo flow; Razorpay test mode is added only if time permits)

**Protected Core (Never Cut):** Authentication (`FR-001`–`FR-004`), Plans (`FR-009`–`FR-013`), Policies (`FR-014`–`FR-015`), Mitra AI Chat (`FR-018`–`FR-020`), Server-Validated Simulated Payment (`FR-024`), Installable Android APK, Testing, and Internship Documentation.

---

## 2. Functional Requirements

### 2.1 Authentication & Onboarding (Supporting Screens)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-001** | **User Registration & Auto-Seeded Demo Onboarding:** Allow a new demo user to sign up with Full Name, Email, and Password via Supabase Auth (`email + password`), automatically creating their `profiles` row and seeding **3 synthetic demo policies and 2 synthetic nominees** via a server-side DB trigger/function. | Must-have | Register (Supporting) | Days 3 & 6 (W1) |
| **FR-002** | **User Login:** Allow an existing user to sign in with Email and Password via Supabase Auth, displaying clear inline validation and auth error states. | Must-have | Login (Supporting) | Days 4–10 (W1) |
| **FR-003** | **Session Persistence & Logout:** Persist auth session securely on the device across app restarts and provide a working **Log out** action on Profile that clears session and returns to Login. | Must-have | Profile / App Shell | Days 4–10 (W1) |
| **FR-004** | **Splash Screen & Academic Notice:** Display the branded splash screen on launch (matching `DESIGN.html`) and ensure first-time/authenticated users see the clear "Academic Prototype · Synthetic Demo Data" notice. | Must-have | Splash / Home / Profile | Days 25–27 (W4) & W1 |

### 2.2 Home Dashboard (`Home` Tab)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-005** | **Customer Summary Hero:** Display signed-in user's name, dynamically calculated total sum assured across their active demo policies, active policy count, and an unmistakably synthetic **`Demo Profile`** badge (never implying real KYC verification). | Must-have | Home | Days 4–10 (W1) & Days 11–17 (W2) |
| **FR-006** | **Upcoming Premium Due Card:** Identify the user's earliest upcoming unpaid demo policy, dynamically calculate days remaining (`due_date - current_date`) instead of hardcoded `"16 days"`, and provide a primary **Pay (Demo/Test)** CTA and secondary **Auto-pay (Demo)** informational sheet/notice. | Must-have | Home | Days 11–17 (W2) |
| **FR-007** | **e-Services Grid:** Render the 12-tile `e-Services` grid from `DESIGN.html`. **Policy Status** navigates to `Policies`; **Pay Premium** triggers the demo/test payment flow for the due policy; **Premium Calendar** / **Paid Certificate** / **Policy Loan** / **Claim Status** either show informative academic-scope modals/sheets or clearly labelled "Prototype Demo — Not Connected to Live LIC" notices without claiming live execution. | Must-have | Home | Days 4–10 (W1) & W2 |
| **FR-008** | **Mitra Insight Banner & Popular Plans Strip:** Display the Mitra insight card (tapping opens `Mitra AI` with a pre-filled coverage-gap prompt) and the horizontal `Popular plans` carousel (`See all` switches to `Plans`; tapping a card opens the Plan Detail Sheet). | Must-have | Home | Days 4–10 (W1) |

### 2.3 Plans Catalogue & Estimator (`Plans` Tab + Plan Sheet)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-009** | **Seeded Plan Catalogue:** Fetch and display the 8 seeded sample life insurance plans from Supabase PostgreSQL (`plans` table), with category badge, plan number, name, summary line, and icon/gradient styling. | Must-have | Plans | Days 2–3 (Setup) & Days 4–10 (W1) |
| **FR-010** | **Search & Category Filtering:** Filter plans instantaneously by keyword (matching plan name, plan number, or summary) and by the 7 category pills (`All`, `Endowment`, `Whole Life`, `Term`, `Child`, `Pension`, `ULIP`), showing a clear empty state (`"No plans match. Try asking Mitra AI."`) when zero match. | Must-have | Plans | Days 4–10 (W1) |
| **FR-011** | **Plan Detail Bottom Sheet:** Tapping any plan opens the modal bottom sheet showing plan header, `Min age`, `Max age`, `Term`, `Key benefits` list, verification metadata (`Source / Last verified` date or `Prototype sample`), and footer CTAs (`Ask Mitra`, `Apply / Buy (Demo)`). | Must-have | Plans (Sheet) | Days 11–17 (W2) |
| **FR-012** | **Illustrative Premium Estimator:** Inside the Plan Detail Sheet (for plans with `demo_rate > 0`), allow interactive sliders for `Age` (`18–55`) and `Sum Assured` (`₹2L–₹50L`, or `₹2L–₹200L` for Term) and display an **explicitly labelled "Illustrative Academic Calculation — Not an Official LIC Premium Quotation"** output. | Must-have | Plans (Sheet) | Days 11–17 (W2) |
| **FR-013** | **Ask Mitra from Plan Sheet:** Tapping `Ask Mitra` closes the plan sheet, navigates to `Mitra AI`, and sends `"Tell me about <Plan Name>"`. Tapping `Buy now` shows a clear demo-only inquiry/disclaimer modal rather than pretending real policy issuance. | Must-have | Plans (Sheet) → Mitra AI | Days 11–17 (W2) & W3 |

### 2.4 Policies Management (`Policies` Tab)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-014** | **User-Scoped Policy List:** Fetch and display only the signed-in user's synthetic demo policies from Supabase (`policies` table enforced by RLS), showing status badge (`Due soon` / `In force`), synthetic policy number, plan name, sum assured, mode & premium, next due date, and `paid / total` progress bar. | Must-have | Policies | Days 11–17 (W2) |
| **FR-015** | **Policy Actions (Explain, Sample Receipt, Pay):** Each policy card supports: (a) **Explain** → opens `Mitra AI` with `"Explain my <Plan Name> policy"`, (b) **Receipt** → opens a **Sample Demo Receipt** modal displaying synthetic payment details (no real tax/legal validity), and (c) **Pay** → launches the simulated or test-mode payment flow. | Must-have | Policies | Days 11–17 (W2) & W3 |
| **FR-016** | **Policy Detail View:** Tapping a policy card opens a compact Policy Detail modal/sheet displaying full synthetic attributes (policy start/maturity dates, nominee summary, payment history preview, and demo disclaimer). | Should-have | Policies (Sheet) | Days 11–17 (W2) |
| **FR-017** | **Add Demo Policy (Simulated):** Tapping `Add existing policy` opens a simple form (select from available sample plans, enter synthetic policy label/sum assured/mode) that inserts a new **demo** policy row for the user—explicitly labelled as synthetic addition, not fetching from LIC. | Could-have | Policies (Sheet) | Days 11–17 (W2) |

### 2.5 Mitra AI Assistant (`Mitra AI` Tab)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-018** | **Server-Side Gemini Chat (`mitra` Edge Function):** Send user messages to the `mitra` Supabase Edge Function using the user's Supabase JWT; the Edge Function retrieves relevant plan records and the signed-in user's own demo policies, invokes Gemini API server-side, and returns a grounded response. | Must-have | Mitra AI | Days 18–24 (W3) |
| **FR-019** | **Suggested Prompts & Deep Links:** Display the 4 quick-prompt chips, typing indicator, user/AI chat bubbles, and support deep-link queries passed from `Home` (`Is my life cover enough?`), `Plans` (`Tell me about ...`), and `Policies` (`Explain my ... policy`). | Must-have | Mitra AI | Days 18–24 (W3) |
| **FR-020** | **AI Safety & Boundary Guardrails:** System prompt and response rules must enforce: (a) no fabricated policy rates/bonuses/UINs, (b) explicitly state when information is unverified or requires an official LIC agent/branch, (c) never impersonate an LIC employee or claim live LIC access, (d) restrict personal-policy context strictly to `auth.uid()`, and (e) support English (Must-have) and Hindi/Hinglish text responses (Should-have). | Must-have | Mitra AI | Days 18–24 (W3) |
| **FR-021** | **pgvector Semantic Plan Search *(Deferred / Optional)*:** Deferred by confirmed decision; `mitra` reads the 8 `plans` rows directly from PostgreSQL. May be added later only as an optional post-core enhancement if schedule permits. | Could-have (Deferred) | Backend (`mitra`) | Optional / Deferred |
| **FR-022** | **Persist Chat History *(Optional)*:** Optionally store user/assistant chat turns in `ai_messages` per user. In-memory session chat during app use is sufficient for the protected core. | Could-have (Optional) | Mitra AI | Days 18–24 (W3, optional) |

### 2.6 Payments & Reminders (Week 3 Smart Features)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-023** | **Razorpay Test-Mode Payment *(Optional)* (`pay` Edge Function):** Only if time permits after simulated payments and core stability are verified, allow `pay` Edge Function to create/verify a Razorpay **test-mode** order (`INR`), validating ownership, policy `premium_amount`, `order_id`, signature, and duplicate requests server-side. | Could-have (Optional) | Home / Policies (Sheet) | Day 22 (W3, optional) |
| **FR-024** | **Server-Validated Simulated Demo Payment (Primary Payment Flow):** Build first via the `pay` Edge Function (or validated PostgreSQL `SECURITY DEFINER` function): verify `auth.uid()` ownership, authoritative DB `premium_amount` & `INR` currency, and `idempotency_key` against duplicate submissions; record a `simulated_demo` row in `payments` and atomically increment `policies.premiums_paid` / update `next_due_date` & `status`. Clients must never update `premiums_paid` or insert `payments` directly. | Must-have | Home / Policies (Sheet) | Day 21 (W3) |
| **FR-025** | **Local Due-Date Reminder Notifications *(Optional)*:** Schedule an optional local Expo notification reminding the user of an upcoming demo premium due date. Drop immediately if behind schedule. | Could-have (Optional) | Background / Profile | Day 23 (W3, optional) |

### 2.7 Profile & Settings (`Profile` Tab)

| ID | Requirement | Priority | Screen | Planned Day |
|---|---|---|---|---|
| **FR-026** | **Customer Identity Card:** Display signed-in user's initials avatar, full name, masked contact/demo Customer ID, and a clearly labelled **Demo Customer Summary** (tapping QR icon opens a simple demo ID modal or is omitted/labelled demo). | Must-have | Profile | Days 11–17 (W2) |
| **FR-027** | **Nominees Management (CRUD):** Tapping `Nominees` opens a modal/sub-screen listing the user's demo nominees (`name`, `relationship`, `share %`, total = 100% validation) with ability to add/edit/delete demo nominees in Supabase (`nominees` table with RLS). | Should-have | Profile (Sheet) | Days 11–17 (W2) |
| **FR-028** | **Language & Reminder Preferences (Demo UI):** Allow toggling UI/Mitra preferred language (`English` / `हिंदी` preference) and viewing reminder preferences; clearly mark SMS/WhatsApp toggles as **Demo UI Preferences (No live SMS/WhatsApp sent)**. | Could-have | Profile | Days 11–17 (W2) |
| **FR-029** | **Non-Live Prototype Rows Treatment:** `KYC & documents` (badged **`Demo Profile`**, never implying real KYC verification occurred), `Biometric login`, `Help & grievance`, and `Find an agent / branch` must **never** claim real KYC verification, live 24×7 support, or live branch databases. Each opens an informational modal explaining official LIC channels + synthetic prototype scope. | Must-have | Profile | Days 11–17 (W2) |
| **FR-030** | **Disclaimer & Academic Footer:** Display the explicit non-affiliation disclaimer ("Independent academic prototype · BCA Sem 6 internship · Synthetic demo data · Not affiliated with LIC of India") and remove/replace misleading official registration claims (`IRDAI Regn. No. 512`) so the app never impersonates LIC. | Must-have | Profile | Days 4–10 (W1) |

---

## 3. Non-Functional Requirements

| ID | Category | Requirement | Target / Verification |
|---|---|---|---|
| **NFR-001** | **Security & Tightened RLS** | Every user-owned table (`profiles`, `policies`, `nominees`, `payments`, `ai_messages`) must enforce Supabase RLS (`auth.uid() = user_id`). Clients have **read-only** (`SELECT`) access to `plans`, `policies` payment-sensitive columns (`premiums_paid`, `status`, `next_due_date`, `premium_amount`), and `payments`. Payment updates/records must execute exclusively via the server-side `pay` Edge Function (or validated DB function) after checking ownership, DB amount, `INR` currency, order ID, and duplicate idempotency. | Cross-user query returns `0 rows`; direct client `UPDATE` on `policies.premiums_paid` and direct `INSERT` into `payments` are rejected by RLS. |
| **NFR-002** | **Secrets Management** | Zero privileged secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`) in Expo client code, app bundle, or Git history. Only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in client `.env` (`.env` gitignored). | Repo grep + bundle scan finds 0 server secrets. |
| **NFR-003** | **Privacy & Synthetic Data** | Seed data, test accounts, and viva screenshots must use purely synthetic personas and masked/fake policy identifiers; logs must never print passwords, JWTs, or full policy numbers. | Manual audit of seed data & console logs. |
| **NFR-004** | **Performance & Responsiveness** | Screen transitions under ~300ms; local plan search/filter instant (<50ms for 8 plans); Mitra AI Edge Function timeout handled gracefully within 15s with loading dots and retry option. | Tested on physical Android device via Expo Go & APK. |
| **NFR-005** | **Offline & Network Resilience** | When offline or when Supabase/Gemini fails, the app must not crash; it must display a friendly inline error banner/state with a **Retry** button. | Airplane-mode smoke test on Android. |
| **NFR-006** | **Visual Fidelity** | Preserve `DESIGN.html` hex palette (`lic-50..900`, `gold-300..500`, `#f6f8fc`), `Mukta` font, 5-tab bar with elevated Mitra orb, and rounded-card spacing. | Side-by-side comparison vs. `DESIGN.html`. |
| **NFR-007** | **Accessibility & Touch Targets** | All interactive buttons/tabs meet minimum `44×44 dp` touch target, inputs have accessible labels, and text contrast meets readability standards (dark text on `#f6f8fc`/`#ffffff`, white/gold-300 on `lic-800/900`). | Manual check on Android phone. |
| **NFR-008** | **Maintainability & Viva Readiness** | Modular, single-purpose JS components (`src/screens/`, `src/components/`, `src/lib/`) and 2 clean TS Edge Functions (`mitra`, `pay`) that the single developer can read and explain in viva. | Code review by student developer before Day 24. |

---

## 4. Feature Scope Matrix

| Feature | Requirement IDs | Priority | Screen(s) | Data Source | Dependency | Real vs. Demo Status |
|---|---|---|---|---|---|---|
| Email/Password Auth & Logout | FR-001–003 | Must-have | Login, Register, Profile | Supabase Auth | Supabase project | **Real** auth for demo accounts |
| Branded Splash & Academic Notice | FR-004, FR-030 | Must-have | Splash, Home, Profile | Static assets | Expo Splash / Assets | **Real** UI + explicit disclaimer |
| Home Dashboard & Dynamic Due Countdown | FR-005–008 | Must-have | Home | Supabase `profiles`, `policies`, `plans` | Auth + DB | **Real** DB queries on **synthetic** records |
| e-Services Grid (12 Tiles) | FR-007 | Must-have | Home | Local navigation / info modals | Policies / Pay | Navigation (`Policies`, `Pay`) **real**; external services **demo placeholder** |
| Plan Catalogue, Search & Category Filters | FR-009–010 | Must-have | Plans | Supabase `plans` (8 seeded rows) | DB seed | **Prototype sample** plan catalogue |
| Plan Detail Sheet & Illustrative Estimator | FR-011–013 | Must-have | Plans (Sheet) | Supabase `plans` + client math | Plans | **Illustrative academic calculation** (not official quote) |
| User-Scoped Policies List & Actions | FR-014–016 | Must-have / Should | Policies | Supabase `policies` (RLS read-only) | Auth + RLS | **Synthetic** demo policy records |
| Sample Receipt Modal | FR-015 | Must-have | Policies (Sheet) | Supabase `policies` / `payments` | Policies | **Simulated** sample receipt |
| Add Demo Policy Form | FR-017 | Could-have | Policies (Sheet) | Server-validated RPC / `policies` | Auth + Plans | **Simulated** synthetic policy creation |
| Mitra AI Chat (Gemini Edge Function) | FR-018–020 | Must-have | Mitra AI | Edge Function `mitra` → Gemini API + Postgres | Supabase + Gemini key | **Real** Gemini AI over **demo/sample** data |
| Chat History Persistence | FR-022 | Could-have (Optional) | Mitra AI | Supabase `ai_messages` | Auth + RLS | **Optional** (in-memory chat is core) |
| pgvector Semantic Plan Search | FR-021 | Could-have (Deferred) | Backend (`mitra`) | Postgres `pgvector` | Embeddings setup | **Deferred** (Mitra reads 8 rows directly) |
| Simulated Demo Payment (Primary) | FR-024 | Must-have | Home / Policies | Edge Function `pay` → `payments` + `policies` | Auth + `pay` validation | **Server-validated simulated** demo payment |
| Razorpay Test-Mode Payment | FR-023 | Could-have (Optional) | Home / Policies | Edge Function `pay` + Razorpay Sandbox | Razorpay test keys | **Optional test mode** (only if time permits) |
| Due-Date Reminder Notifications | FR-025 | Could-have (Optional) | Device Notifications | `expo-notifications` | Policies due dates | **Optional** local reminder |
| Profile & Demo Nominees CRUD | FR-026–027 | Must-have / Should | Profile | Supabase `profiles`, `nominees` | Auth + RLS | **Real** DB CRUD on **synthetic** nominees |
| KYC, Biometrics, SMS/WA, Branch, Grievance | FR-028–029 | Must-have (safe handling) | Profile | Static info modals | Profile | **Demo Profile / Prototype Info** (never real KYC/live service) |
| Voice Input (`mic` in Mitra) | — | Won't-have | Mitra AI | Static notice | — | **Confirmed:** honest unavailable notice |

---

## 5. User Roles & Permissions

Only **one runtime user role** exists in the 30-day prototype:

| Role | Capabilities | Restrictions (Enforced via Supabase RLS) |
|---|---|---|
| **Authenticated Demo Customer** | Read `plans` catalogue; read/update own `profiles`; read own `policies` & `payments`; manage own `nominees`; call `mitra` and `pay` Edge Functions for own account. | Cannot directly `UPDATE` payment-sensitive `policies` fields (`premiums_paid`, `status`, `next_due_date`) or directly `INSERT` fake `payments` rows. Cannot read/modify/delete any other user's data or modify `plans`. |
| **Unauthenticated Visitor** | Can view only Splash, Login, and Register screens. | Blocked from all 5 main tabs and all database tables/Edge Functions. |

*(No Admin, Agent, or Underwriter roles exist in the 30-day scope.)*

---

## 6. Cross-Cutting UI States & Demo Data Rules

Every core screen (`Home`, `Plans`, `Mitra AI`, `Policies`, `Profile`) must explicitly handle five states:
1. **Unauthenticated:** Redirect cleanly to `Login` screen; never show hardcoded `Arjun Sharma` data before login.
2. **Loading:** Clean skeleton/spinner indicators matching `lic-50` / `slate-200` card shapes.
3. **Empty:**
   - `Plans` search returns 0 results → `"No plans match. Try asking Mitra AI."` + reset filter action.
   - `Policies` has 0 policies → Friendly card explaining no demo policies exist yet (with button to seed/add demo policy or explore Plans).
   - `Nominees` has 0 nominees → `"No demo nominees added yet"` + Add button.
4. **Error / Offline:** Non-crashing banner with readable message (e.g., `"Couldn't load policies. Check your connection."`) and **Retry** button.
5. **Demo Data Labelling:** Persistent non-intrusive badge or footer text making clear that policy data, receipts, and estimates are academic demonstration data only.
