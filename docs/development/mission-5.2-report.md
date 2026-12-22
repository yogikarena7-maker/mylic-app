# MyLIC — Mission 5.2 Deployment & Live Verification Report

**Date:** 2026-12-03  
**Project Ref:** `ytkagcuobuatypecrxuh` (production)  
**Scope:** Server-Verified `simulated_demo` Payments (`pay` Edge Function + Hardened Mobile Checkout & Receipt Flow)

---

## 1. Deployment Inspection & Configuration Status

| Check | Result | Observed Evidence |
| :--- | :--- | :--- |
| **`pay` Edge Function Deployment** | **PASS** | Deployed strictly `pay` via `npx.cmd supabase functions deploy pay --yes` (without `--no-verify-jwt`). `npx.cmd supabase functions list` reports `slug: "pay"`, `status: "ACTIVE"`, `version: 1`, **`verify_jwt: true`**. |
| **`mitra` Function Preserved** | **PASS** | `slug: "mitra"`, `status: "ACTIVE"`, `version: 4`, `verify_jwt: true`; unauthenticated `POST /functions/v1/mitra` returns **HTTP `401`**. |
| **Migrations & RLS Preserved** | **PASS** | `npx.cmd supabase migration list --remote` shows `202612010001` through `202612010005` identically on local and remote. `git diff -- DESIGN.html supabase/migrations/ supabase/functions/mitra/ supabase/config.jsonc` is empty. |
| **Edge Runtime Secrets Audit** | **PASS** | `npx.cmd supabase secrets list` confirms `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (names + SHA-256 digests only; no plaintext values printed). Zero Razorpay keys configured. |

---

## 2. Live Verification Results (`POST /functions/v1/pay`)

| Verification Item | Status | Observed Output / Notes |
| :--- | :--- | :--- |
| Unauthenticated request (no `Authorization` header) | **PASS** | Returns **HTTP `401`**: `{"success":false,"error":{"code":"UNAUTHORIZED","message":"Authentication token is required."}}` |
| Unauthenticated request (malformed Bearer JWT) | **PASS** | Returns **HTTP `401`**: `{"code":"UNAUTHORIZED_INVALID_JWT_FORMAT","message":"Invalid JWT"}` (enforced by gateway `verify_jwt: true`) |
| Android Metro production export (`npx.cmd expo export --platform android`) | **PASS** | Compiled `3415` modules cleanly (`exit 0`, `.hbc` generated with zero bundler errors). |
| Authenticated `simulated_demo` payment, invalid payload/override rejection, repeated idempotency key, DB state (`payments`, `policies.premiums_paid`, `next_due_date`, `status`), & `is_duplicate` receipt reconciliation | **NOT VERIFIED** | Blocked in automated CLI run: public `supabase.auth.signUp()` rejected synthetic `@example.com` / `@mylic-academic.dev` addresses (`Email address "..." is invalid`), and only 1 existing confirmed account (`gmail.com`) exists in `auth.users`. Credentials were never requested in chat. Run `scripts/verify-live-pay.mjs` locally with dedicated synthetic test account env vars (`MYLIC_TEST_EMAIL`, `MYLIC_TEST_PASSWORD`) to complete live authenticated checks. |
| Interactive Android device checkout & receipt flow (Expo Go) | **NOT VERIFIED** | Requires manual interactive test on physical Android device / emulator using Expo Go against deployed `pay`. |

---

## 3. Local Hardening & Automated Test Results

All local tests and static checks remain green:
- `node scripts/test-pay-edge-function.mjs`: **PASS (`6 / 6`)**
- `node scripts/test-mobile-pay-integration.mjs`: **PASS (`10 / 10`)** — covers `AsyncStorage` persistence across simulated app restarts, per-user isolation, lost-response server reconciliation, offline retry key preservation, `is_duplicate: true` reconciliation, and receipt matching by `payment_id`
- `node scripts/test-mitra-edge-function.mjs`: **PASS (`9 / 9`)**
- `node scripts/test-mobile-mitra-integration.mjs`: **PASS (`5 / 5`)**
- Strict TypeScript check on `supabase/functions/pay/handler.ts`: **PASS (`0 errors`)**
- Babel parse check (`@babel/core` + `babel-preset-expo`) on all 10 created/modified `src/` JS/JSX files: **PASS (`10 / 10`)**
- Secret & mutation boundary scan (`src/`, `supabase/functions/pay/`): **PASS (`0` leaks / `0` direct DB writes / `0` `--no-verify-jwt` flags)**

---

## 4. Next Steps to Complete Live Sign-Off (Before Starting Mission 5.3)

1. Run live authenticated verification locally with a dedicated synthetic test account (never commit credentials):
   ```powershell
   $env:MYLIC_TEST_EMAIL="<synthetic-test-email>"
   $env:MYLIC_TEST_PASSWORD="<synthetic-test-password>"
   node scripts/verify-live-pay.mjs
   Remove-Item Env:MYLIC_TEST_EMAIL, Env:MYLIC_TEST_PASSWORD
   ```
2. Launch Expo (`npx.cmd expo start -c`), open MyLIC on Android (Expo Go), tap **Pay** on a synthetic policy, confirm **"Simulated Demo Payment — No Real Money Charged."**, verify the receipt `SIM-DEMO-*`, `premiums_paid` increment, updated `next_due_date`, and retry/restart recovery.
