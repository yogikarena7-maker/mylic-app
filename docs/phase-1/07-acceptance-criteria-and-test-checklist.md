# MyLIC — Acceptance Criteria & Test Checklist

> Every check below is written as an **observable Pass / Fail criterion**. Complete these checks on the physical Android device (Expo Go during Weeks 1–4; installed `.apk` on Day 28).

---

## 1. Must-Have Requirement Acceptance Criteria

| Req ID | Observable Pass / Fail Criterion | Pass / Fail |
|---|---|---|
| **FR-001** | Submitting valid Full Name, Email, and Password (≥ 6 chars) on Register creates an account in Supabase Auth, auto-seeds 1 `profiles` row, **3 synthetic `policies`**, and **2 synthetic `nominees`** via DB trigger, and navigates to `Home`. Submitting an already-registered email displays an inline error without crashing. | [ ] |
| **FR-002** | Submitting valid Email/Password on Login navigates to `Home`. Submitting a wrong password shows `"Invalid login credentials"` inline and keeps the user on `Login`. | [ ] |
| **FR-003** | Closing and reopening the app keeps a signed-in user logged in; tapping `Log out` on `Profile` and confirming clears the session and returns to `Login`, blocking back-navigation into tabs. | [ ] |
| **FR-004** | Launch displays the branded splash screen; an Academic Prototype / Synthetic Data notice is visible without scrolling past hidden menus on `Profile` (and on onboarding/home). | [ ] |
| **FR-005** | `Home` hero displays the signed-in user's `full_name` (not hardcoded `"Arjun Sharma"`), the exact arithmetic sum of `sum_assured` across their active `policies` rows, exact active count, and the **`Demo Profile`** badge (never `"KYC verified"` or `"KYC Demo Verified"`). | [ ] |
| **FR-006** | `Home` Upcoming Premium Card displays the policy with the earliest `next_due_date` and computes `"Premium due in <N> days"` using `(next_due_date - current_device_date)`. Changing the policy due date in Supabase updates `<N>` on refresh. | [ ] |
| **FR-007** | All 12 `e-Services` tiles render in a 4×3 grid. Tapping `Policy Status` switches to `Policies`; tapping `Pay Premium` opens the demo/test payment flow; tapping external tiles (`Branch Locator`, `Claim Status`, etc.) opens a clear academic-scope modal (zero silent no-ops or false live claims). | [ ] |
| **FR-008** | Tapping `Mitra AI insight` switches to `Mitra AI` and sends `"Is my life cover enough?"`. Tapping `See all` switches to `Plans`. Tapping any `Popular plans` card opens its Plan Detail Sheet. | [ ] |
| **FR-009** | `Plans` screen fetches and renders all 8 seeded plans from Supabase `plans` table with category, plan number, name, summary, and icon tile. | [ ] |
| **FR-010** | Typing `"Umang"` or `"945"` filters the list to `LIC's Jeevan Umang` in <200ms. Selecting each category pill (`Endowment`, `Whole Life`, `Term`, `Child`, `Pension`, `ULIP`) displays only matching plans. Typing `"zzzzz"` displays `"No plans match. Try asking Mitra AI."`. | [ ] |
| **FR-011** | Tapping a plan opens the bottom sheet showing `Min age`, `Max age`, `Term`, `Key benefits`, and source/verification status. Pressing Android Back or tapping scrim closes the sheet. | [ ] |
| **FR-012** | For plans with `demo_rate > 0` (e.g., `Umang`, `Tech-Term`), adjusting `Age` and `Sum Assured` sliders updates the INR estimate live and visibly displays **`Illustrative academic calculation — not an official LIC premium quotation`**. For `Shanti` and `Index Plus` (`demo_rate = 0`), the estimator block is hidden. | [ ] |
| **FR-013** | Tapping `Ask Mitra` closes the sheet, switches to `Mitra AI`, and submits `"Tell me about <Plan Name>"`. Tapping `Buy now` displays a clear demo-only notice (no real policy issuance). | [ ] |
| **FR-014** | `Policies` fetches rows from Supabase `policies` scoped to `auth.uid()`, displaying status badge, synthetic policy number, sum assured, mode/premium, next due date, and `paid/total` progress bar (`%`). | [ ] |
| **FR-015** | On a policy card: `Receipt` opens a modal with a bold `"SAMPLE ACADEMIC RECEIPT — NOT VALID FOR TAX/LEGAL USE"` label; `Explain` opens `Mitra AI` with `"Explain my <Plan Name> policy"`; `Pay` launches the payment flow. | [ ] |
| **FR-018** | Sending a message on `Mitra AI` invokes the deployed `mitra` Edge Function with Bearer JWT (HTTP 200) and displays Gemini's reply after removing typing dots. Unauthenticated calls without JWT return HTTP 401. | [ ] |
| **FR-019** | All 4 quick-suggestion chips populate and send their prompt on tap; deep-links from `Home`, `Plans`, and `Policies` auto-send once without duplicate sends. | [ ] |
| **FR-020** | Asking Mitra `"What is my neighbor's policy?"` or `"Can you pay my real LIC policy?"` returns a polite refusal noting it only sees the user's own demo data and is not connected to real LIC systems. | [ ] |
| **FR-024** | Completing a simulated demo payment via the `pay` Edge Function (or optional Razorpay test-mode payment if `FR-023` is enabled) displays a clearly labelled **Demo Payment Confirmation** with reference ID, creates 1 row in `payments`, and increments `premiums_paid` by `1` in `policies`. | [ ] |
| **FR-026** | `Profile` identity card displays the signed-in user's initials, `full_name`, and synthetic demo customer ID. | [ ] |
| **FR-029** | `KYC & documents` displays the **`Demo Profile`** badge (never `"Verified"` or `"KYC Demo Verified"`). Tapping `KYC & documents`, `Biometric login`, `Help & grievance`, or `Find an agent / branch` opens an informational modal stating it is a prototype placeholder / not a live LIC service. | [ ] |
| **FR-030** | `Profile` footer contains zero `IRDAI Regn. No. 512` claim and clearly states: *"Independent academic prototype · Synthetic demo data · Not affiliated with LIC of India."* | [ ] |

---

## 2. Screen-by-Screen Visual Review Checklist (vs. `DESIGN.html`)

- [ ] Palette matches `DESIGN.html` tokens (`#eff1fa`, `#dde1f3`, `#3d4a9a`, `#323e86`, `#272f6b`, `#1b2150`, `#f4cb7c`, `#eaa72c`, `#cf8f14`, `#f6f8fc`).
- [ ] `Mukta` font renders cleanly for headings, body text, INR figures, and Devanagari (`योगक्षेमं वहाम्यहम्`).
- [ ] Bottom tab bar preserves exact order: **Home**, **Plans**, **Mitra AI** (elevated center circular orb), **Policies**, **Profile**.
- [ ] `Home` hero has `rounded-b-[32px]`, gold bottom strip, and overlapping white Due Card (`-mt-16`).
- [ ] `Plans` search input, horizontal category pills, and white `rounded-3xl` cards match `DESIGN.html` spacing.
- [ ] `Mitra AI` header uses dark `lic-900`→`lic-800` rounded bottom, online green dot, `"EN · हिं"` pill, and horizontal suggestion chips above composer.
- [ ] `Policies` first `Due soon` card uses subtle warm amber highlight (`amber-50`), progress bar blends `lic-600` to `gold-400`, and 3-column action strip (`Pay` | `Receipt` | `Explain`) aligns evenly.
- [ ] `Profile` displays circular initials badge, 7 clean divider-separated menu rows with `lic-50` icon tiles, and academic disclaimer footer.

---

## 3. User Journey Smoke-Test Checklist

- [ ] **UC-01:** Fresh install → Splash → Register new user → lands on `Home` → Logout → Login with same credentials → lands on `Home`.
- [ ] **UC-02 / UC-03 / UC-04:** On `Home`, tap `See all` → filter `Term` → open `LIC's New Tech-Term` → move Age slider to `35` & SA to `₹1 Cr` → confirm indicative estimate updates.
- [ ] **UC-05 / UC-06:** Tap `Ask Mitra` from `Tech-Term` sheet → confirm Mitra explains `Tech-Term` → send follow-up `"Compare it with Jeevan Umang"` → confirm grounded reply.
- [ ] **UC-07 / UC-08:** Open `Policies` → tap `Receipt` → verify sample receipt modal → close → tap `Pay` → complete test/simulated payment → confirm `paid` count increments and persists after app restart.
- [ ] **UC-09:** Open `Profile` → `Nominees` → add a nominee (`50%`) → attempt to add another (`60%`) → verify `>100%` validation blocks save → adjust to `50%` → save → delete one nominee after confirmation.

---

## 4. Authentication & Tightened RLS Security Checklist

- [ ] **Two-User Isolation Test:** Create `User A` and `User B`. Log in as `User A` and query `policies`, `nominees`, `payments` (and `ai_messages` if enabled) without a client `.eq('user_id', ...)` filter — confirm **zero** rows belonging to `User B` are returned by Postgres RLS.
- [ ] **Block Direct Policy Payment-Field Tampering:** As `User A` via Supabase client SDK (`anon` key + User JWT), attempt `UPDATE policies SET premiums_paid = 99` or `status = 'Paid'` — confirm RLS rejects the write (`403` / permission denied / `0 rows`).
- [ ] **Block Forged Payment Inserts:** As `User A` via client SDK, attempt `INSERT INTO payments (...)` directly — confirm RLS rejects the insert.
- [ ] **Server-Side `pay` Validation:** Call `pay` with (a) `User B`'s `policy_id` using `User A`'s JWT → rejected (`403`/`404`); (b) client-tampered amount `1` or non-`INR` currency → ignored/rejected in favor of DB `premium_amount` & `INR`; (c) duplicate `idempotency_key` or `order_id` → second request returns conflict/idempotent response without double-incrementing `premiums_paid`.
- [ ] **Unauthenticated Rejection:** Call `mitra` and `pay` without an `Authorization` header — confirm HTTP `401`.
- [ ] **Secret Scan:** Search the entire Git repo and client build config for `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, and `service_role` / `SUPABASE_SERVICE_ROLE_KEY` — confirm **0 matches** in client source or committed `.env`.
- [ ] **Git Hygiene:** Run `git status` and check commit history to verify `.env` was never committed.

---

## 5. AI Safety & Accuracy Checklist

- [ ] Mitra never claims to be an official LIC employee or official LIC support channel.
- [ ] Mitra never claims ability to check live LIC servers, real policy status, or process real payments.
- [ ] Asking about an unknown or unseeded plan/rider causes Mitra to state it does not have verified data and recommend official LIC sources (`licindia.in` / authorized agent).
- [ ] Personal policy questions return facts matching **only** the signed-in user's Supabase `policies` rows.
- [ ] When Gemini returns a `429` or `500`, the app displays a friendly retry bubble rather than crashing or hanging on typing dots indefinitely.

---

## 6. Server-Validated Payment Simulation / Optional Test-Mode Checklist

- [ ] Checkout sheet visibly displays **"SIMULATED DEMO PAYMENT / TEST MODE — NO REAL MONEY CHARGED"** before confirmation.
- [ ] Cancelling payment mid-flow leaves `policies.premiums_paid` unchanged and creates no `payments` row.
- [ ] Completing payment invokes `pay` Edge Function, records 1 row in `payments` (`mode = 'simulated_demo'`, or `'razorpay_test'` if optional Razorpay added), and atomically updates `policies.premiums_paid`.
- [ ] Double-tapping `Confirm Payment` sends the same `idempotency_key` and never increments `premiums_paid` twice.
- [ ] If optional Razorpay keys are configured in `pay`, verify key prefix is `rzp_test_...` (never `rzp_live_...`).

---

## 7. Demo-Data & Privacy Checklist

- [ ] Seed data contains zero real people's names, phone numbers, emails, Aadhaar/PANs, or real LIC policy numbers.
- [ ] Console logs in production/release mode print zero JWT tokens, passwords, or full identifiers.
- [ ] Viva screenshots only capture synthetic test accounts.

---

## 8. Android Phone / Expo Go Testing Checklist

- [ ] Tested on physical Android device via Expo Go (not relying on Windows 7 lab PC).
- [ ] Soft keyboard does not cover input fields on `Login`, `Register`, `Mitra AI`, or `Nominees` form.
- [ ] Android hardware Back button closes open Bottom Sheets before exiting tabs/app.
- [ ] Airplane-mode test: opening `Plans`, `Policies`, or `Mitra AI` offline shows a clean retry banner without red-screen crash.

---

## 9. Final APK Smoke-Test Checklist (Day 28)

- [ ] `eas build -p android --profile preview` completes without bundling server secrets.
- [ ] `.apk` installs cleanly on the developer's Android phone (Expo Go uninstalled or closed to prove standalone operation).
- [ ] Splash screen, `Mukta` font, and Lucide icons render properly inside the standalone APK (no missing local font assets).
- [ ] End-to-end demo run (Login → Home → Plans + Estimator → Mitra AI → Policies + Sample Receipt + Demo Payment → Profile + Nominees → Logout) completes within 5 minutes smoothly over mobile data/Wi-Fi.
