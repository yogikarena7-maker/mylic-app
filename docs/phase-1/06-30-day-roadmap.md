# MyLIC — 30-Day Single-Developer Roadmap

> **Capacity:** 1 Student Developer × 30 Calendar Days × ~3–4 focused hours/day  
> **Hard Feature Freeze:** **Day 24** (No new features after Day 24)  
> **Workflow Rule:** Build and verify one screen/module at a time on your physical Android phone (Expo Go) before starting the next block. Write academic report sections as each feature completes.

---

## 1. Phase & Milestone Overview

| Phase / Block | Days | Focus | Protected / Optional |
|---|---|---|---|
| **Phase 1** | **Day 1** | Requirements, UI/UX Spec, Architecture & Planning (`docs/phase-1/`) | Mandatory (Complete today) |
| **Phase 2 (Setup)** | **Days 2–3** | Expo, Supabase, GitHub, Hello World on Phone, DB Tables + RLS + 8 Plans Seed | Mandatory Core |
| **Week 1 (Foundation)** | **Days 4–10** | Theme, Fonts (`Mukta`), 5-Tab Nav, Auth (Login/Register/Logout), Plans Search & Filter | Mandatory Core |
| **Week 2 (Core Screens)** | **Days 11–17** | Plan Detail Sheet & Illustrative Estimator, My Policies + Sample Receipt, Home Live Data, Profile + Nominees | Core (`Policies`, `Home`, `Profile`) + Should (`Nominees`) |
| **Week 3 (Smart Features)** | **Days 18–24** | `mitra` Edge Function + Gemini (direct Postgres read; `pgvector` deferred), `pay` Edge Function (Simulated first; Razorpay optional), Optional Reminders/Chat Persistence. **Day 24 Feature Freeze.** | Core (`Mitra`, Simulated `pay`) + Optionals |
| **Week 4 (Finish & Viva)** | **Days 25–30** | Phone Bug Bash, Splash & Polish, Installable EAS APK Build & Installed Test, Internship Report/Diagrams/Screenshots & Viva Rehearsal | Mandatory Finish |

---

## 2. Day-by-Day Plan (3–4 Hours/Day)

### Phase 1 — Requirements & Design Finalisation
- **Day 1 (Phase 1 — Current):** Inspect `DESIGN.html` and `MyLIC_30_Day_Build_Plan (1).pdf`; produce all 9 specification files in `docs/phase-1/`.  
  *DoD:* All 9 Phase 1 docs reviewed and approved; zero code scaffolded yet.

### Phase 2 — Environment, Repo & Database Setup (Days 2–3)
- **Day 2 (Setup Part 1 — Tooling & Hello World):** Initialize GitHub repository (`main` + feature-branch workflow, `.gitignore` blocking `.env`); create Expo project on home PC; install NativeWind + Lucide + SafeArea dependencies; run Hello World on physical Android phone via **Expo Go**.  
  *DoD:* App renders styled placeholder screen on developer's Android phone over Expo Go; initial commit pushed to GitHub. *(Req: NFR-006, NFR-008)*
- **Day 3 (Setup Part 2 — Supabase Schema, Tightened RLS & Auto-Seed Trigger):** Create Supabase free cloud project; create `profiles`, `plans`, `policies`, `nominees`, `payments` (and optional `ai_messages`) tables; lock payment-sensitive `policies` fields and `payments` writes from direct client access; add signup DB trigger to **auto-seed `profiles`, 3 synthetic policies, and 2 synthetic nominees**; seed the **8 sample plans** (with `demo_rate` and verification/source columns); verify `.env` connection from Expo (no service-role key on client).  
  *DoD:* Tables live with tightened RLS verified; app fetches 8 plan titles cleanly with zero server secrets on device. *(Req: FR-001, FR-009, NFR-001, NFR-002)*

### Week 1 — Foundation: Navigation, Auth & Plans (Days 4–10)
- **Day 4 (Theme, Fonts & 5-Tab Shell):** Configure Tailwind/NativeWind tokens (`lic-50..900`, `gold-300..500`, `#f6f8fc`); load `Mukta` font weights; build the 5-tab bottom navigator (`Home`, `Plans`, `Mitra AI` elevated orb, `Policies`, `Profile`) matching `DESIGN.html`.  
  *DoD:* All 5 tabs switch smoothly on phone with exact colours, `Mukta` font, and active states. *(Req: NFR-006, NFR-007)*
- **Day 5 (Shared UI Components & Academic Disclaimer):** Build reusable `ScreenHeader`, `BottomSheet` modal wrapper (with scrim + Android back handler), `Toast`/error retry banner, and standard Academic Prototype Disclaimer banner/footer.  
  *DoD:* Reusable sheet opens/closes smoothly on device. *(Req: FR-004, FR-030, NFR-005)*
- **Day 6 (Login & Register UI + Supabase Auth):** Build supporting `Login` and `Register` screens (in JavaScript); connect `supabase.auth.signInWithPassword` and `signUp` with inline validation; verify the DB trigger auto-creates `profiles` plus **3 synthetic policies and 2 synthetic nominees** on signup.  
  *DoD:* New user can register, sign in, receive auto-seeded demo data, and persist session across app reload. *(Req: FR-001, FR-002, FR-003)*
- **Day 7 (Auth Guard & Logout + Report Section 1):** Gate the 5-tab shell behind session state; add `Log out` confirmation on `Profile`; test invalid credentials and offline errors. Draft SRS Introduction & Auth section in report.  
  *DoD:* Unauthenticated users always land on `Login`; logout clears session cleanly. *(Req: FR-003)*
- **Day 8 (Plans Screen — List & Styling):** Build `Plans` screen matching `DESIGN.html` header, card layout, gradient icon tiles, category micro-labels, and plan numbers reading from Supabase `plans` table.  
  *DoD:* All 8 seeded plans render from Supabase with loading/error states. *(Req: FR-009)*
- **Day 9 (Plans Screen — Search & Category Filter):** Implement real-time search input (`name`, `plan_number`, `summary`) + 7 horizontal category pills (`All`..`ULIP`) + empty state `"No plans match. Try asking Mitra AI."`.  
  *DoD:* Search and category filters work instantaneously on Android phone. *(Req: FR-010)*
- **Day 10 (Week 1 Buffer & Home Shell Static Layout):** Build `Home` visual layout (hero gradient, due card skeleton, 4×3 `e-Services` grid, Mitra insight banner, Popular plans carousel, heritage/disclaimer card) and catch up on any Week 1 slip.  
  *DoD:* Week 1 block passes end-to-end test on phone before starting Week 2. *(Req: FR-008)*

### Week 2 — Core Screens: Plan Estimator, Policies & Profile (Days 11–17)
- **Day 11 (Plan Detail Bottom Sheet):** Wire tapping any plan (from `Home` carousel or `Plans` list) to open the `Plan Detail Sheet` showing age/term cards, `Key benefits` checklist, source/verified note, and `Buy now` demo notice modal.  
  *DoD:* Sheet displays accurate DB data for all 8 plans including `Shanti` and `Index Plus`. *(Req: FR-011, FR-013)*
- **Day 12 (Illustrative Premium Estimator):** Add conditional `Age` and `Sum Assured` sliders (`demo_rate > 0`) inside Plan Sheet with live calculation and explicit `"Illustrative academic calculation — not an official LIC premium quotation"` badge; wire `Ask Mitra` button to switch to `Mitra AI` with pre-filled prompt.  
  *DoD:* Estimator updates smoothly without slider lag on Android. *(Req: FR-012, FR-013)*
- **Day 13 (Policies Screen — RLS Data Connection):** Connect `Policies` screen to Supabase `policies` table (`auth.uid()`); render status badges (`Due soon`/`In force`), policy metrics, progress bar, loading/empty/retry states.  
  *DoD:* Two distinct test accounts see only their own isolated demo policies. *(Req: FR-014, NFR-001)*
- **Day 14 (Policy Detail & Sample Receipt Sheet):** Implement Policy Detail sheet (`FR-016`) and `Receipt` button opening the **Sample Demo Receipt** modal with synthetic ID and academic watermark; wire `Explain` button to `Mitra AI`.  
  *DoD:* Receipt and Policy detail modals render cleanly from live policy rows. *(Req: FR-015, FR-016)*
- **Day 15 (Home Live Data Wiring):** Connect `Home` hero (`full_name`, summed `sum_assured`, policy count) and Upcoming Due Card (earliest `next_due_date`, real date math `due_date - today`) to Supabase; wire Notification bell to due-summary sheet and `e-Services` tiles cleanly.  
  *DoD:* Zero hardcoded `"Arjun Sharma"`, `"₹75,00,000"`, or `"16 days"` strings remain. *(Req: FR-005, FR-006, FR-007)*
- **Day 16 (Profile Screen & Nominees CRUD):** Connect `Profile` identity card to `profiles`; build `Nominees` bottom sheet with add/edit/delete and `share_percent <= 100%` validation backed by `nominees` RLS table.  
  *DoD:* Nominees persist across app restarts and respect RLS. *(Req: FR-026, FR-027)*
- **Day 17 (Profile Safe Placeholders & Report Update):** Wire `Language` toggle (`EN`/`हिंदी` preference), honest informational modals for `KYC & documents` (badged `Demo Profile`), `Biometric`, `Help & grievance`, `Find agent/branch`, and academic disclaimer footer (removing `IRDAI Regn. No. 512`). Draft ER diagram & Week 2 report notes.  
  *DoD:* Every button on all 5 screens does something honest and crash-free; Week 2 complete. *(Req: FR-028, FR-029, FR-030)*

### Week 3 — Smart Features: Mitra AI, Payments & Reminders (Days 18–24)
- **Day 18 (`mitra` Edge Function Setup):** Create and deploy `mitra` Edge Function in TypeScript; store `GEMINI_API_KEY` in Supabase secrets; verify JWT auth check + Postgres read of `plans` & `policies` + system safety prompt.  
  *DoD:* Authenticated test POST returns grounded Gemini reply via Supabase CLI/curl. *(Req: FR-018, FR-020, NFR-002)*
- **Day 19 (Mitra AI Chat UI Integration):** Connect `Mitra AI` screen to `mitra` Edge Function; wire typing dots, suggestion chips, deep-linked queries (`Home` insight, `Plans`, `Policies`), error retry bubble, and honest `"Voice input is not available in this prototype"` mic notice.  
  *DoD:* User can converse with Mitra about plans and own policies on Android phone. *(Req: FR-018, FR-019, FR-020)*
- **Day 20 (Mitra Stability, Safety Testing & Optional Chat Persistence):** Test Mitra guardrails (refusing unverified facts/external policies), bilingual English/Hindi hint support, and timeout recovery (`pgvector` remains **deferred**); add optional `ai_messages` chat persistence (`FR-022`) **only if core chat is already rock-solid**.  
  *DoD:* Mitra passes all AI safety & error-recovery checks on phone. *(Req: FR-020, FR-022)*
- **Day 21 (Server-Validated Simulated Payment — `pay` Edge Function):** Build and deploy the `pay` Edge Function in TypeScript with `simulate_demo` mode: validate caller JWT, policy ownership, authoritative DB `premium_amount`, `INR` currency, and `idempotency_key` against duplicates before writing `payments` and updating `policies.premiums_paid`; wire the Simulated Demo Payment UI sheet (`FR-024`).  
  *DoD:* Direct client writes to `payments`/`premiums_paid` remain blocked by RLS; `pay` updates demo policy cleanly and rejects duplicate requests. *(Req: FR-024, NFR-001)*
- **Day 22 (Optional Razorpay Test Mode OR Stability Buffer):** **Only if schedule is green**, optionally add Razorpay test-mode (`create_order`/`verify_payment`) to `pay` with hosted checkout; otherwise skip Razorpay cleanly and use Day 22 to harden core screens and payment edge cases.  
  *DoD:* Simulated payment is verified rock-solid (plus optional Razorpay test mode only if cleanly working in Expo Go). *(Req: FR-023, FR-024)*
- **Day 23 (Optional Reminders / Could-Have Check & Pre-Freeze Testing):** Add local `expo-notifications` due-date reminder (`FR-025`) or `Add demo policy` (`FR-017`) **only if zero core/testing backlog exists**; otherwise drop optional items and begin pre-freeze phone testing + documentation updates.  
  *DoD:* Core screens, APK readiness, and documentation prioritized over optional extras. *(Req: FR-025, FR-017)*
- **Day 24 (HARD FEATURE FREEZE & Buffer):** Complete any remaining Week 3 edge-case handling; lock feature branch merges into `main`. **NO NEW FEATURES AFTER DAY 24.**  
  *DoD:* Feature freeze tagged in GitHub (`v0.9-freeze`).

### Week 4 — Testing, Polish, APK Build & Viva Prep (Days 25–30)
- **Day 25 (Phone Bug Bash — Auth, RLS & Core Flows):** Run full acceptance & RLS security checklist (`07-acceptance-criteria-and-test-checklist.md`) on Android phone across two test users.  
  *DoD:* All Must-have tests pass; critical/medium bugs logged and fixed.
- **Day 26 (Phone Bug Bash — Mitra, Payments & Offline Resilience):** Test airplane mode, Gemini quota/error recovery, payment cancel/retry, keyboard overlap, and visual review against `DESIGN.html`.  
  *DoD:* Zero app crashes in offline/error scenarios; visual parity verified.
- **Day 27 (Splash Screen, Animations & Final Polish):** Configure `app.json` Android icon, splash screen matching `DESIGN.html`, smooth transitions, and final disclaimer audit across all screens.  
  *DoD:* Clean startup experience and zero unverified claims. *(Req: FR-004, FR-030)*
- **Day 28 (EAS APK Build & Installed APK Smoke Test):** Run `eas build -p android --profile preview` (APK); download and install standalone `.apk` on the developer's Android phone; run full installed-APK smoke test without Expo Go or laptop.  
  *DoD:* Standalone APK installed and verified working end-to-end on phone.
- **Day 29 (Documentation, Diagrams & Screenshots):** Finalize `README.md`, draw.io diagrams (ER, DFD, Use-Case), capture clean phone screenshots (using synthetic data only), and finish internship report sections.  
  *DoD:* Complete report & repository ready for submission.
- **Day 30 (Demo Rehearsal & Viva Preparation):** Rehearse 5–10 minute live phone demo (offline-independent APK) + practice explaining database schema, RLS, `mitra` Edge Function security, and cut decisions for viva questions.  
  *DoD:* Student developer confident to present and defend every component.

---

## 3. Priority & Optional Feature Cut Rules (Protecting Core, APK, Testing & Docs)

| Feature | Status | Rule |
|---|---|---|
| `pgvector` semantic plan search (`FR-021`) | **Deferred** | `mitra` reads the 8 `plans` rows directly from Postgres (~2 KB). |
| Due-date local reminders (`FR-025`) | **Optional** | Drop immediately if any core/testing task needs time; due countdown stays visible on `Home` & `Policies`. |
| Chat history DB persistence (`FR-022`) | **Optional** | In-memory session chat is sufficient; add DB persistence only if schedule is green. |
| Razorpay test-mode flow (`FR-023`) | **Optional** | Simulated payment (`FR-024`) is built **first** via `pay`; add Razorpay test mode only if time and Expo Go compatibility permit. |

**Protected At All Costs:** Login/Register (`Auth` + auto-seed trigger), `Plans` + Illustrative Estimator, `Policies` (tightened RLS), `Mitra AI` chat, Server-Validated Simulated Payment (`pay`), Installable Android APK (Day 28), Phone Testing (Days 25–26), and Internship Documentation (Days 29–30).
