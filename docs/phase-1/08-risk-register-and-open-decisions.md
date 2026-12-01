# MyLIC — Risk Register & Open Decisions

---

## 1. Risk Register (Single-Developer Project)

| Risk ID | Risk Description | Likelihood | Impact | Mitigation | Owner | Trigger | Fallback |
|---|---|---|---|---|---|---|---|
| **RISK-01** | **AI IDE generates broken or overly complex code** that the student cannot debug or explain in viva. | High | High | Prompt Antigravity for **one screen/function at a time** (per PDF rule); inspect every generated file and test on Android phone before moving on. | Student Dev | Code fails on Expo Go or student cannot explain how a component works. | Revert branch commit; ask AI to simplify into smaller functions before proceeding. |
| **RISK-02** | **Underestimating integration time** (NativeWind config, Expo Go version mismatch, Supabase client polyfills). | High | High | Dedicate Days 2–3 strictly to Hello World + DB connection before building screens; keep Week 4 as pure buffer/polish. | Student Dev | Setup takes > Day 3 or NativeWind styling breaks on Android. | Lock working Expo SDK + NativeWind versions; fall back to standard React Native `StyleSheet` for stubborn components using exact hex tokens. |
| **RISK-03** | **Supabase RLS misconfiguration or payment-table tampering** allowing cross-user reads or forged `payments`/`premiums_paid` updates. | Medium | High | Enable strict RLS on Day 3; block client writes on `payments` and payment-sensitive `policies` fields; route all payment updates through validated `pay` Edge Function; run Day 25 isolation & tamper tests. | Student Dev | Test query leaks rows or client SDK succeeds in writing `payments`/`premiums_paid`. | Lock down RLS policies and server-side RPC immediately before Day 24. |
| **RISK-04** | **API key exposure** (`GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, or `service_role`) committed to GitHub or bundled in Expo. | Medium | Critical | Never put server secrets in `.env` or `EXPO_PUBLIC_*` vars; store exclusively in Supabase Edge Function secrets; add `.env` to `.gitignore` on Day 2. | Student Dev | Secret appears in `git diff` or client JS. | Immediately rotate/revoke exposed key in Google AI Studio / Razorpay / Supabase and purge from repo. |
| **RISK-05** | **Inaccurate or hallucinated insurance facts** in plan catalogue or Mitra AI replies. | Medium | High | Treat all 8 HTML plan entries as prototype samples until verified against `licindia.in` brochures; enforce strict Gemini system prompt + source/verification fields. | Student Dev | Plan detail or Mitra states unverified bonus rates, UINs, or guarantees. | Replace unverified numeric claims with general verified summaries + `"Verify on licindia.in"` disclaimer. |
| **RISK-06** | **Unreliable network** during development or live academic viva demo. | Medium | Medium | Implement graceful offline/error retry banners (`NFR-005`) and local state guards; test APK over mobile hotspot prior to viva. | Student Dev | Lab Wi-Fi drops or Supabase/Gemini times out during demo. | Switch to phone mobile data; showcase offline-resilient screens and recorded backup demo video/screenshots if venue has zero signal. |
| **RISK-07** | **Gemini API free-tier quota / latency (`429` / timeout)** during testing or viva. | Medium | Medium | Keep system prompts concise (~8 plans); implement 15s timeout + friendly retry bubble in Mitra UI; avoid spamming calls during UI testing. | Student Dev | `mitra` Edge Function returns `429` or takes >15s. | Wait for quota window, use concise fallback reply on error, and have backup API key ready in Supabase secrets if needed. |
| **RISK-08** | **Razorpay native SDK incompatible with Expo Go** (`react-native-razorpay` requires custom native code, whereas Expo Go only runs pure JS/Expo modules). | High | Medium | Build **server-validated Simulated Demo Payment first (`FR-024`)** on Day 21; attempt optional Razorpay Test Mode only via hosted WebView on Day 22 if time permits. | Student Dev | Razorpay checkout crashes in Expo Go or takes >1 day. | Drop optional Razorpay (`FR-023`) immediately and rely on the verified Simulated Demo Payment (`FR-024`). |
| **RISK-09** | **Expo EAS cloud build queue delays or build failure** on Day 28. | Medium | High | Test `eas build:configure` early (or start Day 28 build at start of session); keep dependencies minimal and Expo-Go-compatible; Days 29–30 act as buffer. | Student Dev | EAS free-tier queue >2 hours or Gradle build error. | Read EAS build logs with AI assistant, fix dependency mismatch, and re-queue build on Day 28 evening/Day 29 morning. |
| **RISK-10** | **Single-developer time crunch (3–4 hrs/day)** threatening APK build, testing, or documentation. | Medium | High | `pgvector` is already deferred; keep Razorpay, reminders, and chat persistence optional and drop them immediately if Week 3 slips. | Student Dev | Week 2 finishes past Day 17 or Week 3 falls behind. | Drop optional `FR-023`, `FR-025`, `FR-022` to protect core screens, Days 25–26 testing, Day 28 APK, and Days 29–30 docs. |
| **RISK-11** | **Scope creep** (adding admin panels, OCR, live e-KYC, or extra screens after Day 24). | Medium | High | Lock scope to `02-requirements-and-scope.md`; enforce **Day 24 hard feature freeze** with a Git tag. | Student Dev | Temptation to add new e-Service workflows in Week 3/4. | Log idea under "Future Enhancements" in report; do not write code for it. |
| **RISK-12** | **Evaluator misunderstands prototype as claiming real LIC integration.** | Low | High | Keep `"Academic Prototype · Synthetic Demo Data · Not Affiliated with LIC"` visible in Splash, Home, Estimator, Sample Receipt, and Profile footer; remove `IRDAI Regn. No. 512`. | Student Dev | Reviewer asks how real LIC policies are fetched. | Clearly explain in viva that LIC has no public policy API and demonstrate Supabase RLS + synthetic demo data design. |

---

## 2. Confirmed Decisions & Remaining Open Decisions

### 2.1 Confirmed Decisions (Locked Before Phase 2)

| ID | Topic | Confirmed Decision |
|---|---|---|
| **OD-01** | **Mobile App & Server Language** | **JavaScript** for the React Native + Expo mobile app; **TypeScript** for the 2 Supabase Edge Functions (`mitra`, `pay`). |
| **OD-02** | **Demo User Onboarding** | **Automatically seed 3 synthetic policies and 2 synthetic nominees** on user signup (via server-side DB trigger/function). |
| **OD-04** | **Payment Flow** | Build **server-validated Simulated Demo Payment first** (`FR-024` via `pay`); add **Razorpay Test Mode** (`FR-023`) **only if time permits**. |
| **OD-05** | **Mitra AI `pgvector` Search** | **Deferred** — `mitra` reads the 8 sample `plans` rows directly from PostgreSQL. |
| **OD-06** | **Mitra Voice Mic Button** | Keep honest UX: **display `"Voice input is not available in this prototype"` notice** (no fake listening). |
| **OD-07** | **Branding & Disclaimer** | Keep **MyLIC** branding with **explicit academic non-affiliation disclaimer** (remove `IRDAI Regn. No. 512`). |
| **OD-08** | **Final Deliverable Format** | **Installable Android `.apk`** built via Expo EAS (`preview` profile) on Day 28. |

### 2.2 Remaining Unresolved Decisions

| ID | Decision Question | Known Information | Recommended Default | Consequence if Changed | Deadline | Status |
|---|---|---|---|---|---|---|
| **OD-03** | **Plan Content Verification:** Will the developer verify the 8 sample plans' eligibility/benefits against current `licindia.in` brochures before Day 11, or keep them strictly labelled `"Prototype Sample Plan Data"`? | `DESIGN.html` has 8 plans (`945`, `915`, `936`, `954`, `871`, `874`, `858`, `873`) whose current UINs/eligibility/rates may have changed since the HTML was drafted. | **Verify key eligibility & benefits against `licindia.in` in Week 1** and populate `source_url` + `last_verified_at`; mark any unverified figures as `"Prototype Sample"`. | Leaving unverified figures risks presenting outdated/wrong insurance facts in the viva. | Before Day 11 | **Open — Needs Approval** |
