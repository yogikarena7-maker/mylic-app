# MyLIC — Mission 5.3 Android Integration Verification Plan & Report

**Date:** 2026-12-03  
**Environment Check:** Windows host (`adb` not installed; no `android/` native project; no `eas.json` / `.apk` generated yet).  
**Remote State:** Migration `0006` (`create_synthetic_demo_policy`) applied and SQL security tests passed (`exit 0`); `pay` v1 and `mitra` v4 `ACTIVE` (`verify_jwt: true`).

---

## 1. Focused Android Verification Plan (6 Workflows)

### Workflow 1 — Add Existing Policy (`FR-017`)
1. Sign in with synthetic test account (`User A`), open **Policies** tab, tap **Add existing policy**.
2. Verify amber notice: *"Adds a synthetic demo policy to your academic prototype account. Not linked to official LIC records."*
3. Select a sample plan (e.g. `LIC's New Jeevan Anand`), choose a valid Sum Assured (`₹10L`), entry age (`30`), and cycle through all 4 payment modes (`Yearly`, `Half-Yearly`, `Quarterly`, `Monthly`).
4. Record the preview premium shown by `AddDemoPolicySheet`, tap **Add Synthetic Demo Policy**, and confirm:
   - Toast displays `Added synthetic policy · DEMO-...`.
   - New policy appears in **Policies** with `Due soon` status, `0 of N premiums paid`, and exact server-calculated `premium_amount` matching `estimateDemoPremium`.
   - Pull-to-refresh and cold-restart app: confirm new `DEMO-*` policy persists on **Policies** and **Home**.

### Workflow 2 — Payment Integration (Mission 5.2)
1. Tap **Pay** on the newly created `DEMO-*` policy.
2. Confirm `PayConfirmSheet` displays **"Simulated Demo Payment — No Real Money Charged."** and server-verified INR amount.
3. Confirm payment -> verify toast `SIM-DEMO-...`, `SampleReceiptSheet` opens with matching `payment_id` / `reference_id`, `premiums_paid` increments `0 -> 1`, `next_due_date` advances by 1 period, and `status` updates to `In force`.
4. Verify **PolicyDetailSheet** payment history displays the `SIM-DEMO-*` row; test retry/timeout idempotency (no duplicate payment row created).

### Workflow 3 — Mitra Chat Persistence (`FR-022`)
1. Open **Mitra AI**, send 1 question in **English** and 1 question in **Hindi** (switch language pill).
2. Force-close and reopen the app as `User A` -> verify both EN & HI turns and source cards restore cleanly.
3. Tap Trash (**Clear chat**) -> confirm dialog -> verify transcript resets to welcome bubble and stays cleared after restart.
4. Send a message as `User A`, sign out in **Profile**, sign in as `User B` -> verify `User B` sees **zero** of `User A`'s chat history.

### Workflow 4 — Home Notifications
1. Open **Home** -> verify gold dot on the header Bell icon appears only when `unreadBadgeCount > 0`.
2. Tap Bell -> verify `NotificationsSheet` shows overdue/due-soon alerts, recent `SIM-DEMO-*` payment alerts, and reminder status banner.
3. Tap **Pay** / **Receipt** / **Go to Policies** / **Settings** -> verify each navigates cleanly without modal stacking freezes.

### Workflow 5 — Policy Statement
1. Open **Home → Paid Certificate** (or **Policies → Policy & Premium Statement**).
2. Verify amber non-tax watermark (`SYNTHETIC ACADEMIC STATEMENT — NOT AN OFFICIAL LIC CERTIFICATE OR VALID SECTION 80C TAX PROOF.`), total cover, policy count, total simulated payments, and ledger rows match Supabase `policies` + `payments`.
3. Tap **Share Statement Summary** -> confirm native Android Share sheet opens with formatted summary text.

### Workflow 6 — Local Due-Date Reminders (`FR-025`) *(Android Dev Build / APK)*
1. On an Android development build or EAS `.apk`, open **Profile → Premium reminders**.
2. **Permission Denied:** Deny OS notification permission -> verify app saves preference gracefully, shows `reminders_perm_denied`, and does not crash.
3. **Permission Granted:** Grant permission and toggle **On** -> verify toast reports scheduled count (`7-day` and `1-day` triggers at 09:00 AM for unpaid policies).
4. **Payment / Toggle Off / Logout:** Complete a payment (reschedules/cancels paid-up policy), toggle **Off**, and **Log out** -> verify only `mylic-due-reminder` notifications are cancelled (other apps' notifications remain untouched).

---

## 2. Current Verification Status Report

| Workflow / Check | Status | Details |
| :--- | :--- | :--- |
| Code & Architecture Audit (Workflows 1–6) | **PASS** | Inspected `AddDemoPolicySheet.js`, `policyService.js`, `PayConfirmSheet.js`, `SampleReceiptSheet.js`, `mitraChatStore.js`, `NotificationsSheet.js`, `PolicyStatementSheet.js`, `reminderService.js`, `MainAppShell.js`. Zero bugs or `DESIGN.html` regressions found; SQL & JS premium formulas match across all 4 modes and `18..55` age bounds. |
| Local Automated Suites (`test-mission5-3-features.mjs`, `test-pay-edge-function.mjs`, `test-mobile-pay-integration.mjs`, `test-mitra-edge-function.mjs`, `test-mobile-mitra-integration.mjs`) | **PASS** | All local unit/integration suites pass (`6/6`, `6/6`, `10/10`, `9/9`, `5/5`). |
| Android Metro Bundle Export (`expo export --platform android`) | **PASS** | Bundled `3487` modules cleanly (`.hbc` 6.6MB) in Mission 5.3E. |
| **1. Add Existing Policy (Live Android E2E)** | **BLOCKED** | No Android device/emulator (`adb` missing) and no synthetic test user session available in CLI. |
| **2. Payment Integration on New Policy (Live Android E2E)** | **BLOCKED** | Depends on Workflow 1 on live Android device / synthetic user session. |
| **3. Mitra Chat Restart & Multi-Account Isolation (Android E2E)** | **BLOCKED** | Requires interactive Android device cold-restart + 2 synthetic test accounts (`User A`, `User B`). |
| **4. Home Notifications (Android E2E)** | **NOT TESTED** | Pending interactive Android device session. |
| **5. Policy Statement & Share Sheet (Android E2E)** | **NOT TESTED** | Pending interactive Android device session. |
| **6. Local Reminders (Android Dev Build / `.apk`)** | **BLOCKED** | Requires `eas.json` + EAS Android development build or preview `.apk` (not yet built; Expo Go SDK 58 restricts full OS notification scheduling). |

---

## 3. Exact Remaining Blockers

1. **No Connected Android Device / Emulator in CLI Environment:** `adb` is not installed/connected, preventing automated UI execution from this terminal.
2. **No EAS Build Configuration (`eas.json`) or Android `.apk` Yet:** Needed to test Workflow 6 (`expo-notifications` OS permission + 7-day/1-day scheduled triggers) outside Expo Go.
3. **Two Synthetic Test Accounts (`User A`, `User B`):** Required to test live multi-account Mitra chat isolation and live `create_synthetic_demo_policy` -> `pay` E2E on device.
