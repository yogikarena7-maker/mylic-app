# MyLIC — Mission 5.2 Detailed Implementation Plan: Server-Verified Simulated Payments

**Status:** Awaiting User Approval Before Modifying Source Code  
**Scope:** Implement the `pay` Supabase Edge Function + mobile payment checkout & receipt flow backed by the existing `public.record_verified_demo_payment(...)` RPC (`202612010003_auth_and_payment_functions.sql`).  
**Preservation Rules:**
- Preserve all customer RLS policies in `0001_initial_schema.sql` (`policies` and `payments` remain client read-only; no new migrations required).
- Keep Razorpay integration **optional and strictly Test Mode only (`rzp_test_*`)** — never accept live keys (`rzp_live_*`) or real-money charges.
- Do not modify `DESIGN.html` or completed Milestones 1–4.
- Do not deploy to Supabase until local tests and security review pass.

---

## 1. Inspected Contract Baseline (Existing DB & App)

### Existing SQL RPC (`202612010003_auth_and_payment_functions.sql`)
- Signature:
  `public.record_verified_demo_payment(p_user_id uuid, p_policy_id uuid, p_mode text, p_idempotency_key text, p_expected_amount numeric, p_currency text DEFAULT 'INR', p_order_id text DEFAULT NULL, p_signature_verified boolean DEFAULT false)`
- Privileges: `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`
- Enforced invariants in DB:
  - `p_mode IN ('simulated_demo', 'razorpay_test')`
  - `p_currency = 'INR'`
  - `p_idempotency_key` length `>= 8`
  - Locks target `public.policies` row (`WHERE id = p_policy_id AND user_id = p_user_id FOR UPDATE`)
  - Checks `p_expected_amount = v_policy.premium_amount`
  - Checks `v_policy.premiums_paid < v_policy.total_premiums` (`23514` if already `'Paid up'`)
  - Atomic idempotency check inside row lock (`is_duplicate = true` on matching retry, `23505` if key reused with mismatched payload)
  - Inserts immutable row into `public.payments` (`SIM-DEMO-*` or `RZP-TEST-*`, `is_demo_data = true`), increments `premiums_paid`, advances `next_due_date`, updates `status` (`'Paid up'` or `'In force'`)
  - Returns: `payment_id, policy_id, amount, currency, mode, reference_id, status, premiums_paid, next_due_date, is_duplicate`.

### Existing Mobile Wiring
- `src/hooks/usePolicies.js` already queries `policies` and `payments` (ordered by `paid_at DESC`) and exposes `refresh()`.
- `src/components/policies/PolicyDetailSheet.js` renders payment history (`payments`) and has `"Pay"` (`onPayPreview`) and `"Receipt"` (`onOpenReceipt`) actions.
- `src/components/policies/SampleReceiptSheet.js` renders `payments[0]` with `reference_id`, `synthetic_policy_no`, `amount`, `mode`, `status`, `paid_at`, and academic watermark.
- `src/screens/HomeScreen.js` (`openPayPreview`) and `src/screens/PoliciesScreen.js` (`handlePayPreview`) currently trigger `DemoInfoModal` placeholders (`"Payments Milestone Preview"`).

---

## 2. File-by-File Implementation Plan

### A. Supabase Edge Function: `supabase/functions/pay/`
1. **`supabase/functions/pay/handler.ts`** (new, dependency-injected for local offline unit tests matching `mitra/handler.ts` architecture):
   - **Method & Body Caps:** `POST` only (`405`), `16 KiB` raw body cap (`400 PAYLOAD_TOO_LARGE`), strict JSON object parsing.
   - **Auth Guard:** Extract `Authorization: Bearer <token>`, call `userClient.auth.getUser(accessToken)`, derive `verifiedUserId = authResult.data.user.id`. Reject missing/invalid tokens with `401` (`403` if Supabase returns 403).
   - **Forbidden Client Overrides:** Reject payloads containing `user_id`, `p_user_id`, `status`, `reference_id`, `signature_verified`, `p_signature_verified`, or `is_demo_data` (`400 FORBIDDEN_PARAMETER`).
   - **Input Validation:**
     - `policy_id`: valid UUID format (`400 INVALID_POLICY_ID`)
     - `mode`: `'simulated_demo'` (default) or `'razorpay_test'` (`400 UNSUPPORTED_MODE`)
     - `currency`: `'INR'` only (`400 UNSUPPORTED_CURRENCY`)
     - `expected_amount`: finite positive number > 0 (`400 INVALID_AMOUNT`)
     - `idempotency_key`: trimmed string, length `8..128`, safe charset `^[A-Za-z0-9_.:-]+$` (`400 INVALID_IDEMPOTENCY_KEY`)
   - **Optional Razorpay Test Mode Gate (`mode === 'razorpay_test'`):**
     - Fail closed (`503 RAZORPAY_LIVE_KEY_FORBIDDEN`) if `RAZORPAY_KEY_ID` starts with `rzp_live_`.
     - Require both `RAZORPAY_KEY_ID` (starting with `rzp_test_`) and `RAZORPAY_KEY_SECRET`; otherwise return `503 RAZORPAY_TEST_NOT_CONFIGURED`.
     - Require `order_id`, `razorpay_payment_id`, and `razorpay_signature`; verify constant-time HMAC-SHA256(`${order_id}|${razorpay_payment_id}`, `RAZORPAY_KEY_SECRET`) via `crypto.subtle` before passing `p_signature_verified: true`. (Also support `action: "create_test_order"` strictly with `rzp_test_` credentials if Test Mode is enabled.)
   - **RPC Execution & SQLSTATE Mapping:**
     - Invoke `serviceClient.rpc("record_verified_demo_payment", ...)` with `verifiedUserId`.
     - Map SQLSTATE cleanly:
       - `42501` → `403` (`FORBIDDEN`)
       - `22023` → `400` (`INVALID_PAYMENT_REQUEST`)
       - `23505` → `409` (`IDEMPOTENCY_CONFLICT`)
       - `23514` → `409` (`POLICY_ALREADY_PAID_UP`)
     - Redact any tokens/keys in server logs via `redactSecrets(...)`.
   - **Response Contract:**
     - `200`: `{ success: true, payment: { payment_id, policy_id, amount, currency, mode, reference_id, status, premiums_paid, next_due_date, is_duplicate } }`
     - `4xx`/`5xx`: `{ success: false, error: { code, message } }`

2. **`supabase/functions/pay/index.ts`** (new entrypoint):
   - Reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, optional `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` from `Deno.env`.
   - Instantiates `createUserClient` & `createServiceClient` identically to `supabase/functions/mitra/index.ts` and serves via `Deno.serve(handler)`.

---

### B. Mobile Client Payment Layer: `src/utils/` & `src/services/`
1. **`src/utils/paymentResponse.js`** (new):
   - `PAYMENT_ERROR_CODES` (`NOT_CONFIGURED`, `UNAUTHENTICATED`, `INVALID_INPUT`, `FORBIDDEN`, `IDEMPOTENCY_CONFLICT`, `ALREADY_PAID_UP`, `TIMEOUT`, `SERVICE_UNAVAILABLE`, `NETWORK_ERROR`, `UNKNOWN`).
   - `generateIdempotencyKey(policyId)`: deterministic-prefix unique key (`mylic-pay-<shortId>-<timestamp>-<random>`, >= 20 chars).
   - `validatePaymentRequest({ policyId, expectedAmount, mode, idempotencyKey })`.
   - `extractPaymentFunctionError(error)` & `normalizePaySuccessResponse(data)` (mirroring `src/utils/mitraResponse.js` so `FunctionsHttpError` response bodies are parsed cleanly).

2. **`src/services/paymentService.js`** (new):
   - `submitDemoPayment({ policyId, expectedAmount, mode = "simulated_demo", idempotencyKey, session, supabaseClient, isConfigured = true, timeoutMs = 20000 })`.
   - Invokes `supabaseClient.functions.invoke("pay", { body })` with race timeout and clean error normalization. Never embeds secrets or trusts client-side user IDs.

---

### C. Mobile Checkout UI & Receipt Flow: `src/components/policies/`, `src/screens/`, `src/i18n/`
1. **`src/components/policies/PayConfirmSheet.js`** (new):
   - Built with existing `BottomSheetModal`, `AppButton`, `COLORS`, and `Mukta` typography (strictly preserving `DESIGN.html` navy-gold styling).
   - Shows:
     - Academic prototype simulated-payment notice banner (explicitly states "No real money is charged").
     - Policy summary card: `plan_name`, `synthetic_policy_no`, `next_due_date`, installment progress (`premiums_paid / total_premiums`), payment mode badge (`Simulated Demo (INR)`), and formatted amount (`formatINR(policy.premium_amount)`).
     - Preserves one `idempotencyKey` per sheet session so retrying a timed-out request is idempotent instead of double-charging; regenerates a fresh key when a new payment sheet opens.
     - Displays loading spinner during submission, localized EN/HI error + Retry button on failure, and calls `onSuccess(paymentResult, policy)` on completion.

2. **`src/screens/PoliciesScreen.js`** (updated):
   - Replace `handlePayPreview(policy)` placeholder modal with real `PayConfirmSheet` opening for the selected policy (or show friendly `"Policy already Paid up"` notice if `status === "Paid up"` or `premiums_paid >= total_premiums`).
   - On `PayConfirmSheet` success:
     1. Await `refresh()` from `policiesData` so `policies` and `payments` update immediately from Supabase.
     2. Close `PayConfirmSheet`, update/close `detailPolicy` cleanly, show toast confirmation (`SIM-DEMO-...`), and automatically open `SampleReceiptSheet` displaying the new receipt (`payments[0]` / new payment result).

3. **`src/screens/HomeScreen.js`** (updated):
   - Replace `openPayPreview()` (`"Payments Milestone Preview"`) with `PayConfirmSheet` for `nextDuePolicy` (keeping `"No Due Demo Premium"` modal if all policies are paid up).
   - Accept `onPaymentSuccess` or handle `PayConfirmSheet` + `SampleReceiptSheet` directly in `HomeScreen` so paying from Home `"Pay Demo"` card or `"Pay Premium"` service tile refreshes `policiesData` and opens `SampleReceiptSheet` immediately without leaving Home, keeping the Home tab layout untouched.

4. **`src/i18n/translations.js`** (updated):
   - Add bilingual EN + HI strings for `PayConfirmSheet` (title, simulated notice, installment progress, confirm CTA, processing label, error messages, paid-up message, payment success toast).
   - Keep `PlanDetailSheet` `onBuyDemo` informational modal intact (catalog preview), and update stale `"Payments milestone"` preview labels only for the wired checkout flows.

---

## 3. Local Testing & Security Verification Plan (Pre-Deployment Gate)

1. **Automated Edge Function Handler Tests (`scripts/test-pay-edge-function.mjs`):**
   - Reject non-`POST` (`405`), oversized JSON (`400`), malformed JSON (`400`), missing/invalid JWT (`401`/`403`).
   - Reject forbidden client override fields (`user_id`, `signature_verified`, `reference_id`, `status`).
   - Validate `policy_id` UUID, `mode`, `INR` currency, positive `expected_amount`, `idempotency_key` length.
   - Verify `verifiedUserId` passed to `record_verified_demo_payment` comes exclusively from `getUser(jwt)`.
   - Verify DB error mapping: `42501` → `403`, `22023` → `400`, `23505` → `409`, `23514` → `409`.
   - Verify idempotent retry response (`is_duplicate: true`) and fresh success response (`SIM-DEMO-*`).
   - Verify Razorpay Test Mode guard: rejects `rzp_live_` keys, returns clean `503` when Test keys absent, validates HMAC-SHA256 (passes valid signature, rejects forged signature with `403`).
   - Verify `redactSecrets()` masks tokens/secrets in logs/errors.
2. **Automated Mobile Payment Service & Integration Tests (`scripts/test-mobile-pay-integration.mjs`):**
   - Request validation, stable retry `idempotencyKey` handling, `supabase.functions.invoke("pay")` payload shape, error-code extraction, timeout handling, and EN/HI translation key completeness.
3. **TypeScript / Static & Regression Checks:**
   - Run `npx tsc --noEmit` / `deno check` (if Deno CLI is installed) on `supabase/functions/pay/`.
   - Re-run existing Milestone 2 RLS & Milestone 4 Mitra tests (`test-mitra-edge-function.mjs`, `test-mobile-mitra-integration.mjs`, `test-milestone2-rls.mjs`).
   - Scan codebase to confirm zero secrets, zero client direct writes to `payments`/`policies`, and `DESIGN.html` / Milestones 1–4 untouched.
4. **Deployment Gate:**
   - **Stop after local tests and security review pass.** Share test outputs and diff summary with you before deploying `pay` to Supabase or running live Android verification.
