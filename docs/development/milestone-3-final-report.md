# MyLIC — Milestone 3 Final Report (UI, Navigation & Auth Integration)

**Target Stack:** React Native `0.88.1` + Expo SDK `~58.1.0` (JavaScript) + NativeWind `4.2.7` + Supabase (`@supabase/supabase-js ^2.120.0`)  
**Visual Source of Truth:** `DESIGN.html` (untouched)  
**Deployed Migrations:** `202612010001`–`202612010004` (untouched)

---

## Section 1 — Milestone Summary

Milestone 3 (**Missions 3.1 through 3.7**) has implemented the full authenticated 5-tab customer prototype and integrated it cleanly with the existing Supabase Auth flow (`Welcome`, `Login`, `SignUp`, `ForgotPassword`, `AuthContext`):

- **Mission 3.1 (Shared UI Foundations):** Installed `expo-linear-gradient` (`~58.0.4`) and `@react-native-community/slider` (`5.2.1`); extracted `assets/logo-full.png` and `assets/logo-mark.png`; created gradient tokens, Indian-currency/date formatters, `BrandLogo`, `ScreenHeader`, `MitraOrb`, `BottomSheetModal`, `DemoInfoModal`, `ToastBanner`, and `StateBanner`.
- **Mission 3.2 (Authenticated Shell & 5-Tab Navigation):** Built floating `BottomTabBar` (`Home | Plans | Mitra AI | Policies | Profile` with elevated spinning `MitraOrb`), `MainAppShell` (dynamic `StatusBar`, Android `BackHandler`, cross-tab handoffs), and wired `App.js`.
- **Mission 3.3 (Data Hooks & Home Screen):** Implemented `usePlans`, `usePolicies`, and `useNominees`, and built `HomeScreen` (hero banner, dynamic due countdown card, 4×3 e-Services grid, Mitra insight card, popular plans carousel, heritage/academic disclaimer).
- **Mission 3.4 (Plans):** Built `PlansScreen` (search, category pills, tags, popularity badges, loading/empty/error states) and `PlanDetailSheet` (specs, sample benefits, unverified sample notice, interactive Age/Sum Assured estimator for `demo_rate > 0`).
- **Mission 3.5 (Policies):** Built `PoliciesScreen`, `PolicyDetailSheet`, and `SampleReceiptSheet` using RLS-scoped `policies` and `payments` queries, honest `"SAMPLE ACADEMIC RECEIPT — NOT VALID FOR TAX OR LEGAL USE"` banner, and prototype notices for `Pay` and `Add existing policy`.
- **Mission 3.6 (Mitra AI & Profile):** Built `MitraScreen`, `ChatBubble`, and grounded local preview responder (`mitraPreview.js`), plus `ProfileScreen` (customer summary card, QR preview, all 7 `DESIGN.html` rows, live `preferred_language` & `reminders_enabled` updates on `profiles`, `NomineesSheet` CRUD with `<=100%` share validation, safe logout confirmation, and academic footer).
- **Mission 3.7 (Final Audit & QA):** Audited all 5 tabs, `DESIGN.html` parity, security boundaries, and RN compatibility; lifted shared hooks & Mitra chat state into `MainAppShell` to fix a tab-switch data race and lost chat transcript bug; fixed Android `<Slider>` feedback jitter, Android modal `KeyboardAvoidingView`, Android Devanagari text clipping (`includeFontPadding`), `Plans` card alignment, and `Policies` footer border classes; reran syntax/import, unit, `expo-doctor`, Android `.hbc` export, and Git checks.

---

## Section 2 — Five-Tab Audit

| Tab | Status | Audit Summary |
|---|---|---|
| **Home** | Implemented & Audited | Displays signed-in `profile.full_name`, summed `totalCover`, active policy count, `Demo Profile` badge, dynamic `nextDuePolicy` countdown, 12 e-Service tiles, Mitra insight handoff, `popularPlans` carousel opening `PlanDetailSheet`, pull-to-refresh, and loading/empty/error states. |
| **Plans** | Implemented & Audited | Fetches `public.plans`, filters live by keyword and category pill (`All`, `Endowment`, `Whole Life`, `Term`, `Child`, `Pension`, `ULIP`), opens `PlanDetailSheet` with `min_age`/`max_age`/`term_label`, `perks`, `verification_status`, and interactive `Slider` estimator (`demo_rate > 0`). |
| **Mitra AI** | Implemented & Audited | Renders rounded `lic-900 → lic-800` header with spinning `MitraOrb`, `"Prototype assistant · local preview"` label, `"EN · हिं"` toggle, animated 3-dot typing indicator, comparison cards, 4 suggestion chips, honest mic notice, keyboard-aware composer, and lifted persistent chat transcript. |
| **Policies** | Implemented & Audited | Fetches RLS-scoped `public.policies` & `public.payments`, renders `Due soon` highlight, monospace `synthetic_policy_no`, progress bar, `Pay` preview notice, `Receipt` (`SampleReceiptSheet`), `Explain` → Mitra handoff, `PolicyDetailSheet`, and `Add existing policy` boundary notice. |
| **Profile** | Implemented & Audited | Displays initials avatar, `profile.full_name`, `user.email`, `demo_customer_code`, QR summary modal, all 7 settings rows, live Supabase `UPDATE` for `preferred_language` (`en`/`hi`) & `reminders_enabled`, `NomineesSheet` CRUD enforcing `<=100%` share, logout confirmation, and non-affiliation footer. |

---

## Section 3 — Design Fidelity (`DESIGN.html` Comparison)

- **Verified Matches:**
  - Exact `lic-50..900`, `gold-300..500`, `#f6f8fc` canvas, `#ffffff` surface palette, and `Mukta` font family across all 5 weights.
  - Exact 5-tab floating bar (`rounded-[26px]`, `Home | Plans | Mitra AI | Policies | Profile`) with elevated `-mt-7` spinning orb and `bg-lic-50` active pill.
  - Exact section hierarchy across `Home` (overlapping `-mt-16` due card, 4×3 e-Services, Mitra insight, horizontal carousel, gold heritage card), `Plans` (search + pills + detail sheet), `Mitra AI` (dark rounded header + chips + left/right bubbles), `Policies` (status pills, gradient progress bar, 3-action strip, dashed CTA), and `Profile` (initials card + 7 rows).
- **Intentional Academic Compliance Substitutions (Text Only):**
  - Hardcoded `"Arjun Sharma"`, `"KYC verified"`, `"16 days"`, and `"IRDAI Regn. No. 512"` are replaced with live `profile.full_name`, `Demo Profile`, dynamic `next_due_date` countdown, and an explicit non-affiliation academic disclaimer.
- **React Native Platform Equivalents & Limitations:**
  - `expo-linear-gradient` replaces CSS `linear-gradient` backgrounds and the `6px` bottom gold hero strip.
  - `react-native-svg` `<RadialGradient>` circles replace CSS `blur-2xl`/`blur-md` glows and render the spinning `.orb` ring with `react-native-reanimated`.
  - High-opacity white surface + Android `elevation` replaces CSS `backdrop-blur` on `BottomTabBar`.
  - `@react-native-community/slider` replaces HTML `<input type="range">`.
  - Fake `9:41` status bar and outer web bezel are omitted in favor of real `SafeAreaProvider` insets and dynamic `expo-status-bar`.

---

## Section 4 — Functional Testing

| Check / Flow | Method | Result / Status |
|---|---|---|
| JS/JSX syntax & relative import check (all 41 `.js` files) | `@babel/parser` scan | **PASS** |
| Input validation helpers (`validateEmail`, `validateFullName`, `validatePassword`, `validateConfirmPassword`) | Node unit assertions via Babel CJS transform | **PASS** |
| Formatting helpers (`formatINR`, `formatCompactINR`, `formatDueDate`, `getInitials`) | Node unit assertions via Babel CJS transform | **PASS** |
| Mitra local preview responder (`compare`, `next premium` grounded reply) | Node unit assertions via Babel CJS transform | **PASS** |
| Expo Go live 5-tab interaction (Home/Plans/Mitra/Policies/Profile, Slider drag, Nominee CRUD, Language persistence, BackHandler, Keyboard, App restart) | Physical Android device | **NOT TESTED** *(No physical Android/`adb` device attached to this environment; verified auth flow & Signup error state visually on user-supplied screenshot earlier)* |
| Milestone 2 RLS & DB security suite (`DB-01`–`DB-12`) | Executed earlier (`test-milestone2-rls.mjs` + `milestone2_security_checks.sql`) | **PASS** *(see `milestone-2-final-report.md`)* |

---

## Section 5 — Security Review

- **Client Key Hygiene:** `src/lib/supabase.js` reads only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Secret scan (`Select-String` across `App.js` and `src/**/*.js`) found **0** occurrences of `sb_secret_`, `SERVICE_ROLE`, `GEMINI_API`, or `RAZORPAY_KEY`.
- **RLS & Write Boundaries:**
  - `plans`, `policies`, and `payments` are queried strictly read-only (`SELECT`) from the client.
  - `profiles` updates write only permitted columns (`preferred_language`, `reminders_enabled`) scoped by `eq("id", user.id)`.
  - `nominees` CRUD is scoped by `eq("user_id", user.id)` and validates `share_percent` `<= 100%` client-side while respecting server trigger `enforce_nominee_share_limit()` (`23514`).
  - No fake client payment mutation, fake Gemini API calls, or migration edits (`0001`–`0004` untouched).

---

## Section 6 — Technical Verification

- **JavaScript/JSX & Import Scan:** `SYNTAX_AND_IMPORTS_OK: 41` files (exit code `0`).
- **Unit Assertions:** `ALL_UNIT_ASSERTIONS_PASS` (exit code `0`).
- **Expo Doctor (`npx.cmd expo-doctor`):** `20/20 checks passed. No issues detected!` (exit code `0`).
- **Android Production Bundle (`npx.cmd expo export --platform android --output-dir _tmp_dist`):** Succeeded — `3405` modules + `9` assets (`logo-full.png`, `logo-mark.png`, 7 `Mukta` `.ttf` fonts) compiled to `_expo/static/js/android/index-bc1d1f490c8d5dc1326f71785c9d2592.hbc` (`6.3MB`), exit code `0`. Temporary `_tmp_dist` removed afterward.
- **Git Verification:**
  - `git diff --name-only DESIGN.html supabase/migrations/` returned empty (untouched).
  - `git diff --check` passed cleanly on all code files (one pre-existing trailing whitespace line noted on `milestone-2-final-report.md:3`).
  - Working tree remains uncommitted locally per instructions.

---

## Section 7 — Remaining Issues & Limitations

1. **Pending On-Device Android Verification:** Physical Android Expo Go testing across all 5 tabs, `<Slider>` dragging, keyboard behavior in `MitraScreen` and `NomineesSheet`, Devanagari slogan rendering (`योगक्षेमं वहाम्यहम्`), and app-reopen persistence must be confirmed on the target Android phone.
2. **Deferred Milestone 4+ Capabilities (By Scope):**
   - `Mitra AI` runs in grounded local preview mode (live Gemini API via `mitra` Edge Function is Milestone 4).
   - `Pay` buttons show checkout previews only (`pay` Edge Function + `record_verified_demo_payment` integration is Milestone 4/5).
   - Non-live e-Services (Loan, Claim, Bonus, Agent/Branch/Doctor Locator, Complaint) and `Add existing policy` display honest academic boundary notices.
3. **Unused Legacy Files:** `src/screens/AuthenticatedHomeScreen.js` and `src/screens/PlaceholderTabScreen.js` remain unused on disk (excluded automatically from Metro `.hbc` bundle).

---

## Section 8 — Final Verdict

**COMPLETE WITH LIMITATIONS** — All Milestone 3 screens, navigation, hooks, design-fidelity equivalents, and audit fixes are implemented and pass static, unit, `expo-doctor`, and Android Hermes production export verification, with interactive physical-device Expo Go testing and Milestone 4+ live AI/payment Edge Functions remaining documented limitations.
