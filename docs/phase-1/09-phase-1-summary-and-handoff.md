# MyLIC — Phase 1 Summary & Phase 2 Handoff

**Phase Status:** Phase 1 Complete (Day 1) — **Awaiting Developer Approval before starting Phase 2**  
**Implementation Status:** Zero code, zero dependencies, zero database migrations, and zero Edge Functions created in Phase 1.

---

## 1. What Phase 1 Established

Phase 1 translated the visual prototype ([DESIGN.html](../../DESIGN.html)) and delivery plan ([MyLIC_30_Day_Build_Plan (1).pdf](../../MyLIC_30_Day_Build_Plan%20(1).pdf)) into a cohesive, single-developer specification tailored to a 30-day BCA Semester 6 internship window (~3–4 hours/day):

1. **Clear Academic & Safety Boundaries:** Established MyLIC as an independent academic prototype with synthetic demo data, no live LIC API connection, no real payments, and explicit non-affiliation disclaimers (replacing misleading prototype claims such as `IRDAI Regn. No. 512`).
2. **Locked Visual Identity & 5-Tab Architecture:** Preserved `DESIGN.html` tokens (`lic-50..900`, `gold-300..500`, `#f6f8fc`), `Mukta` typography, Lucide icons, and the exact 5-tab bar (`Home`, `Plans`, `Mitra AI`, `Policies`, `Profile`), adding only minimal **Login** and **Register** supporting screens required by Supabase Auth.
3. **Traceable Requirements & Testable Acceptance Criteria:** Defined `FR-001`–`FR-030` and `NFR-001`–`NFR-008`, mapped every Must-have item to a screen, user flow (`UC-01`–`UC-10`), roadmap day, and pass/fail check.
4. **Pragmatic & Hardened Single-Developer Architecture:** Confirmed React Native + Expo (**JavaScript** for app UI, **TypeScript** for the 2 Supabase Edge Functions `mitra` and `pay`), Supabase Auth + PostgreSQL with tightened RLS (blocking direct client writes to `payments` or payment-sensitive `policies` fields), server-validated `pay` Edge Function, server-side Gemini API, and installable EAS `.apk` build.

---

## 2. Final Confirmed Scope Summary

### Protected Core (Must-Have — Never Cut)
- **Authentication & Onboarding (`FR-001`–`FR-004`):** Supporting Login/Register screens + persistent Supabase Auth session + Logout + auto-seeded **3 synthetic policies and 2 synthetic nominees** + Splash/Academic notice.
- **Home Dashboard (`FR-005`–`FR-008`):** Dynamic total cover, dynamic due-date countdown (`due_date - today`), **`Demo Profile`** badge (never `KYC verified`), `e-Services` grid, Mitra insight card, and `Popular plans` carousel.
- **Plans Catalogue & Illustrative Estimator (`FR-009`–`FR-013`):** 8 seeded sample plans, real-time search & 7 category filters, Plan Detail Sheet with source/verification metadata, `Ask Mitra` deep link, and explicitly labelled illustrative academic calculation (`demo_rate > 0`).
- **Policies (`FR-014`–`FR-015`):** User-scoped read-only RLS policy list, progress bars, `Sample Demo Receipt` modal, and `Explain` deep link to Mitra.
- **Mitra AI (`FR-018`–`FR-020`):** Server-side `mitra` Edge Function calling Gemini (reading 8 plans directly from Postgres) with safety guardrails, suggestion chips, deep-linked prompts, and honest unavailable notice on the mic button.
- **Server-Validated Simulated Payment (`FR-024`):** Built first via `pay` Edge Function validating ownership, DB `premium_amount`, `INR` currency, and `idempotency_key` before updating `payments` and `policies.premiums_paid`.
- **Profile & Compliance (`FR-026`, `FR-029`, `FR-030`):** User identity card, honest prototype modals for non-live rows (`KYC & documents` badged `Demo Profile`, `Biometric`, `Help`, `Branch`), and clear academic disclaimer footer.
- **Delivery (`Week 4`):** Installable Android `.apk`, physical phone testing, and internship documentation.

### Deferred & Optional Features (Never Jeopardize Core, APK, Testing, or Docs)
- **Confirmed Deferred:** `pgvector` semantic plan search (`FR-021`).
- **Optional Only (Drop Immediately if Schedule Tightens):**
  - Razorpay test-mode flow (`FR-023`, Day 22)
  - Due-date local reminders (`FR-025`, Day 23)
  - Chat history DB persistence (`FR-022`, Day 20)

*(Other secondary items: `FR-016` Policy Detail Sheet, `FR-017` Add Demo Policy, `FR-027` Nominees CRUD, `FR-028` Language UI preference.)*

---

## 3. Confirmed Decisions & Remaining Open Decision

**Confirmed Decisions:**
- **Mobile app (`OD-01`):** JavaScript | **Edge Functions:** TypeScript.
- **Demo onboarding (`OD-02`):** Automatically seed 3 synthetic policies and 2 nominees via server-side DB trigger.
- **Payment (`OD-04`):** Simulated first (`pay` Edge Function); Razorpay test mode only if time permits.
- **`pgvector` (`OD-05`):** Deferred (direct Postgres read of 8 plans).
- **Mic button (`OD-06`):** Show honest unavailable notice.
- **Branding (`OD-07`):** `MyLIC` with explicit academic non-affiliation disclaimer (no `IRDAI Regn. No. 512`).
- **Final build (`OD-08`):** Installable Android `.apk` via EAS.

**Remaining Unresolved Decision:**
- **`OD-03` (Plan Content Verification — Deadline Before Day 11):** Confirm whether you will verify the 8 sample plans' eligibility/benefits against current `licindia.in` brochures in Week 1 or keep them strictly labelled `"Prototype Sample Plan Data"`.

---

## 4. Phase 1 Deliverables Index

| # | Document | Relative Path |
|---|---|---|
| 1 | Project Charter | [01-project-charter.md](./01-project-charter.md) |
| 2 | Requirements & Scope | [02-requirements-and-scope.md](./02-requirements-and-scope.md) |
| 3 | UI/UX Design Specification | [03-ui-ux-design-spec.md](./03-ui-ux-design-spec.md) |
| 4 | User Flows & Use Cases | [04-user-flows-and-use-cases.md](./04-user-flows-and-use-cases.md) |
| 5 | Technical Architecture | [05-technical-architecture.md](./05-technical-architecture.md) |
| 6 | 30-Day Roadmap | [06-30-day-roadmap.md](./06-30-day-roadmap.md) |
| 7 | Acceptance Criteria & Test Checklist | [07-acceptance-criteria-and-test-checklist.md](./07-acceptance-criteria-and-test-checklist.md) |
| 8 | Risk Register & Open Decisions | [08-risk-register-and-open-decisions.md](./08-risk-register-and-open-decisions.md) |
| 9 | Phase 1 Summary & Handoff | [09-phase-1-summary-and-handoff.md](./09-phase-1-summary-and-handoff.md) |

---

## 5. Phase 2 Entry Checklist (Days 2–3 Setup)

Do **not** begin Phase 2 until all items below are checked:
- [ ] Developer has reviewed `02-requirements-and-scope.md`, `03-ui-ux-design-spec.md`, and `06-30-day-roadmap.md`.
- [ ] Developer confirms remaining open decision `OD-03` (plan content verification approach before Day 11).
- [ ] Developer has a GitHub account, Supabase Free Tier account, Google AI Studio (Gemini) key, and Expo account ready on their **home PC** (not Windows 7 lab PC) plus Expo Go installed on their Android phone.
- [ ] Developer explicitly approves starting Phase 2 (Days 2–3 Setup).

---

## 6. Approved Phase 2 Handoff Prompt

*(Use this prompt only after approving the Phase 1 documents and confirming Phase 2 start.)*

```text
Phase 1 documents in docs/phase-1/ are approved with these locked decisions:
- Mobile app language: JavaScript; Edge Functions: TypeScript
- Demo onboarding: DB trigger auto-seeds 3 synthetic policies and 2 nominees on user signup
- Tightened RLS: Clients cannot write payments or payment-sensitive policies fields (premiums_paid, status, next_due_date); payments execute server-side via `pay`
- Payments: Simulated first; Razorpay test mode optional only if time permits
- pgvector: Deferred (Mitra reads 8 plans directly from Postgres)
- Branding & labels: MyLIC with academic non-affiliation disclaimer; "Demo Profile" (never KYC verified); estimator uses `demo_rate` as illustrative academic calculation

Execute PHASE 2 ONLY (Days 2–3 Setup from docs/phase-1/06-30-day-roadmap.md):
1. Initialize the JavaScript Expo app (React Native + NativeWind + SafeArea + Lucide), GitHub repo (.gitignore excluding .env), and confirm a Hello World screen renders on my Android phone via Expo Go.
2. Provide the Supabase PostgreSQL schema SQL with tightened Row Level Security policies and signup auto-seed trigger matching docs/phase-1/05-technical-architecture.md, plus seed script for the 8 sample plans from DESIGN.html (using `demo_rate` and source/verification fields).
3. Verify the app connects to Supabase with EXPO_PUBLIC_* keys only (zero service-role or server secrets in client code).

Stop after Phase 2 Setup is verified on the phone. Do not start Week 1 screens (Day 4+) until I confirm Phase 2 works.
```
