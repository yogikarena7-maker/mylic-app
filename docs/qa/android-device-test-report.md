# MyLIC — Android Build & Device/Emulator Verification Report

**Project:** MyLIC (`com.mylic.academic`) · Expo SDK `58.0.0` · React Native `0.88.1`  
**Build & Test Date:** 2026-12-08  
**Host Tooling Observed:** Android SDK installed (`adb.exe` + `emulator.exe`), AVD `Medium_Phone_API_37.0` with WHPX hardware acceleration (`ACCEL_EXIT=0`). No physical USB phone attached.

---

## 1. EAS Configuration & Build Evaluation

| Item | Verified State | Notes |
| :--- | :--- | :--- |
| **EAS Config ([eas.json](file:///c:/PROJECTS/LIC%20APP/eas.json))** | Valid | `preview` profile builds internal distribution Android `.apk`; production profile omitted intentionally. |
| **App Config ([app.json](file:///c:/PROJECTS/LIC%20APP/app.json))** | Updated (`"splash"` added) | `package: "com.mylic.academic"`, `version: "1.0.0"`, `owner: "yogi-79"`, `eas.projectId: "4db0ee1d-0578-4ef0-90b5-a3dc7edb2b6a"`, plugins `expo-font` + `expo-notifications` (`#1b2150`, `mylic-demo-reminders`). Added `"splash"` block during Stage 6 (`#1b2150` + `./assets/splash-icon.png`). |
| **Preview EAS Env Vars (`eas env:list`)** | Clean (Public Only) | `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`sb_publishable_...`) only. Zero server secrets. |
| **Existing Finished Build (`f902553d`)** | `finished` (2026-12-04 06:50 AM) | `https://expo.dev/artifacts/eas/SbT6wOJZ32DEue6uwKpedTxfDM23G9jrQz26wGeGmtU.apk`. Built **before** 2026-12-08 QA fixes & `"splash"` config. |
| **Current Post-QA Local Metro Bundle** | **PASS (`3487` modules)** | `npx.cmd expo export --platform android` compiled `.hbc` (`6.6MB`) + `9` Mukta/logo assets cleanly (`EXIT=0`). |

> [!IMPORTANT]
> Because `app.json` (`splash`) and `src/` received 2026-12-08 QA fixes, **rebuilding one clean `preview` APK (`npx.cmd eas-cli build --platform android --profile preview`) with your approval is recommended** so the final deliverable `.apk` includes every bug fix.

---

## 2. Observed Android Emulator Results (`Medium_Phone_API_37.0` + Dec 4 APK `f902553d`)

| Check | Status | Observed Evidence |
| :--- | :---: | :--- |
| APK Streamed Install (`adb install -r`) | **PASS** | `Performing Streamed Install -> Success` (`INSTALL_EXIT=0`, `92,248,942` bytes). |
| App Launch & Welcome Screen | **PASS** | Launched `com.mylic.academic` cleanly (`0` `AndroidRuntime:E` crashes). UI hierarchy (`window_dump.xml`) confirmed `BrandHeader` (`MyLIC`, `योगक्षेमं वहाम्यहम्`), SVG shield, academic intro card, `Login`, `Create Account`, and Academic Footer. |
| Login Screen & Live Auth Error | **PASS** | Tapping `Login` opened `LoginScreen` cleanly; entering `qa.invalid@gmail.com` / `WrongPass123!` and tapping `Sign In` hit live Supabase Auth and rendered `"Invalid email or password. Please check your credentials."` cleanly. |
| Hardware Back / Keyboard / Touch Checks on Dec 4 APK | **Note Confirmed** | `login_dump.xml` bounds showed pre-QA `Forgot password?` box (`37px` tall) & pre-QA Dec 4 build lacked `App.js` Auth `BackHandler` — both fixed in local source on `2026-12-08`. |

---

## 3. Full 22-Item Android Acceptance Matrix (Device QA Checklist)

Items 1–3 partial smoke tests ran on the Dec 4 APK; full post-login & post-QA physical phone verification remains **`NOT TESTED`** (requires an interactive session with confirmed test credentials + final post-QA APK).

| # | Journey / Criterion | Dec 4 APK Emulator Status | Post-QA Final APK Status |
| :---: | :--- | :---: | :---: |
| 1 | Fresh APK installation | **PASS** | Pending rebuild |
| 2 | Application launch & Splash | **PASS** (launch UI only; splash config added post-build) | **NOT TESTED** |
| 3 | Signup & Login (valid + wrong password) | **PARTIAL PASS** (wrong-password live error verified) | **NOT TESTED** |
| 4 | Logout & login again | **NOT TESTED** | **NOT TESTED** |
| 5 | Session persistence after cold restart | **NOT TESTED** | **NOT TESTED** |
| 6 | Home dashboard (`totalCover`, `Demo Profile`, due countdown, e-Services) | **NOT TESTED** | **NOT TESTED** |
| 7 | Plans listing, search, filters & estimator sliders | **NOT TESTED** | **NOT TESTED** |
| 8 | Plan details bottom sheet & `Ask Mitra` handoff | **NOT TESTED** | **NOT TESTED** |
| 9 | Mitra AI Q&A in English, Hindi, & Hinglish | **NOT TESTED** | **NOT TESTED** |
| 10 | RAG sources & no-result fallback | **NOT TESTED** | **NOT TESTED** |
| 11 | Mitra chat persistence across restart & 2-user isolation | **NOT TESTED** | **NOT TESTED** |
| 12 | Add existing synthetic policy (`create_synthetic_demo_policy`) | **NOT TESTED** | **NOT TESTED** |
| 13 | Policy detail & Nominee CRUD (`<= 100%` share) | **NOT TESTED** | **NOT TESTED** |
| 14 | Simulated demo payment (`pay` -> `SIM-DEMO-*`) | **NOT TESTED** | **NOT TESTED** |
| 15 | Payment idempotency & receipt modal | **NOT TESTED** | **NOT TESTED** |
| 16 | Local reminder permission deny/grant & scheduling | **NOT TESTED** | **NOT TESTED** |
| 17 | Notifications persistence/reschedule & logout cleanup | **NOT TESTED** | **NOT TESTED** |
| 18 | Policy Statement aggregation & Android Share sheet | **NOT TESTED** | **NOT TESTED** |
| 19 | Profile settings & EN/HI language switch | **NOT TESTED** | **NOT TESTED** |
| 20 | Android hardware back button, keyboard & scrolling layout | **PARTIAL** (Login input/keyboard tested pre-QA) | **NOT TESTED** |
| 21 | Airplane-mode / offline error banners & Retry | **NOT TESTED** | **NOT TESTED** |
| 22 | Two-account customer RLS & storage isolation | **NOT TESTED** *(DB RLS verified via SQL rollback suites)* | **NOT TESTED** |
