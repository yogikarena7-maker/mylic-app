# MyLIC — Milestone 3.7.1 Final Polish, Language Settings & Visual Refinement Report

**Scope:** Fix app-wide English/Hindi language selection & persistence, verify reminder preference error-safe persistence, refine policy/plan logos and icons away from flat square boxes, and verify across all 5 tabs.  
**Protected Assets:** `DESIGN.html` and migrations `202612010001`–`202612010004` remain untouched.

---

## 1. Root Cause of the Language Issue

Inspection across `ProfileScreen.js`, `MainAppShell.js`, `AuthContext.js`, `MitraScreen.js`, and the remaining tab screens revealed three combined causes:
1. **No app-wide translation context:** All 5 tabs, `BottomTabBar`, modals, and sheets contained hardcoded English strings. Changing `profiles.preferred_language` only updated the single value label inside `ProfileScreen`'s `"Language"` row.
2. **Decoupled Mitra state:** `MitraScreen` held its own local `useState` for language (`EN · हिं`) and did not persist selections back to `profiles.preferred_language`, while `MainAppShell` initialized `mitraMessages` in English only.
3. **Silent toggle & two-step refresh lag:** `ProfileScreen` performed a two-step `update()` + `refreshProfile()` cycle without an explicit language selection sheet or atomic state confirmation via `AuthContext`.

---

## 2. Files Created & Modified

**Created:**
- `src/i18n/translations.js` — Complete `en` and `hi` dictionaries (`230` keys each) + `formatTranslation()`.
- `src/context/LanguageContext.js` — Syncs active language with `profile.preferred_language`, guards against rapid duplicate selections (`lockRef`), and persists via `AuthContext.updateProfilePreferences`.
- `src/hooks/useTranslation.js` — Consumer hook exposing `language`, `isHindi`, `t`, `setLanguagePreference`, `savingLanguage`, and `languageError`.

**Modified:**
- `App.js` — Wrapped `AppNavigator` in `LanguageProvider` inside `AuthProvider`.
- `src/context/AuthContext.js` — Added atomic `updateProfilePreferences(patch)` (`supabase.from("profiles").update(...).eq("id", session.user.id).select(...).single()`) with duplicate-update mutex (`updatingProfileRef`) and rollback-safe error returns (never updating `profile` state unless Postgres returns the saved row).
- `src/utils/formatters.js` — Added `getPolicyVisualMeta(policy, plans)` and `getLocalizedDueLabel(dateStr, t)`.
- `src/utils/mitraPreview.js` — Added Hindi prompt matching (`तुलना`, `बच्च`, `प्रीमियम`, `लोन`, `कवर`) and localized Hindi responses.
- `src/components/common/BrandLogo.js`, `src/components/common/DemoInfoModal.js`, `src/components/common/StateBanner.js`, `src/components/navigation/BottomTabBar.js`, `src/navigation/MainAppShell.js`
- `src/screens/HomeScreen.js`, `src/screens/PlansScreen.js`, `src/screens/PoliciesScreen.js`, `src/screens/MitraScreen.js`, `src/screens/ProfileScreen.js`
- `src/components/plans/PlanDetailSheet.js`, `src/components/policies/PolicyDetailSheet.js`, `src/components/policies/SampleReceiptSheet.js`, `src/components/profile/NomineesSheet.js`

---

## 3. Translation Implementation Details

- Centralized in `src/i18n/translations.js` (`230` verified matching keys in `en` and `hi`) via `LanguageProvider` + `useTranslation()`.
- Translated UI elements: 5 bottom tab labels, screen headers, all buttons & CTAs, due-date countdowns, 12 `e-Services` tiles & notices, `Plans` categories/estimator labels, `Policies` status badges & progress labels, `SampleReceiptSheet` watermark/fields, `Mitra AI` welcome/suggestions/placeholder/toast, `Profile` 7 rows/language sheet/logout dialog, `NomineesSheet` labels/relationships, and common loading/empty/error states.
- **Preserved untranslated:** `synthetic_policy_no`, `demo_customer_code`, `plan_number`, database IDs, `user.email`, `profile.full_name`, and nominee names.
- All Devanagari text uses `Mukta` with `includeFontPadding: true` and `numberOfLines={1}` guards on tab labels to prevent Android clipping.

---

## 4. Language & Reminder Persistence Verification

| Check | Scope / Method | Status |
|---|---|---|
| EN ↔ HI dictionary key parity (`230` keys) & non-empty Hindi strings | Babel CJS unit check (`assert.deepStrictEqual`) | **PASS** |
| Hindi & English Mitra preview responses | Babel CJS unit check (`getMitraPreviewReply`) | **PASS** |
| Atomic `preferred_language` & `reminders_enabled` DB update + error-safe non-mutation | Static inspection of `AuthContext.updateProfilePreferences` + `LanguageContext` lock | **VERIFIED IN CODE** |
| End-to-end live DB toggle & app-restart persistence on Android phone | Physical Android device (Expo Go) | **NOT TESTED** *(requires on-device check in checklist below)* |

---

## 5. Visual Refinement Changes (Policy Logos, Icons & 5-Tab Polish)

- **Policies Tab (`PoliciesScreen.js`, `PolicyDetailSheet.js`):** Added softly rounded square (`rounded-2xl`) gradient policy emblems (`getPolicyVisualMeta`) with white border highlight and Android `elevation: 3` next to policy titles. *(Intentional approved deviation from `DESIGN.html` line 309, which had no icon in policy cards, keeping `DESIGN.html`'s rounded-square icon geometry.)*
- **Plans & Popular Plans (`PlansScreen.js`, `PlanDetailSheet.js`, `HomeScreen.js`):** Restored `DESIGN.html`'s rounded-square (`rounded-2xl` / `rounded-xl`) plan icon containers while keeping subtle `border-white/30` highlights and `elevation: 3` depth.
- **Brand Logos (`BrandLogo.js`) & `e-Services` Tiles (`HomeScreen.js`):** Kept `BrandLogoMark` (`rounded-xl`, `elevation: 4`) and `BrandLogoFull` (`rounded-2xl`, `elevation: 4`) crisp, and kept the 12 `e-Services` tiles as `rounded-[18px]` with circular `bg-lic-50/70` inner icon halos and `elevation: 2`.
- **Card Elevation Across Tabs:** Added subtle `elevation: 2` (`shadowColor: "#1b2150"`) to white `rounded-3xl` cards in `Home`, `Plans`, `Policies`, and `Profile`.
- **Remaining Intentional Differences vs. `DESIGN.html`:** Synthetic `Demo Profile` / academic disclaimers in place of `"KYC verified"` and `"IRDAI Regn. No. 512"`; native `SafeAreaView` & `StatusBar` in place of fake `9:41` web bezel; `expo-linear-gradient` + SVG radial gradients + Reanimated orb in place of web CSS effects.

---

## 6. Technical Verification Results

- **JS/JSX Syntax & Import Check (`@babel/parser`):** **PASS** — `SYNTAX_AND_IMPORTS_OK: 44` files (`App.js` + all `src/**/*.js`), `0` broken imports.
- **Unit Assertions:** **PASS** — `POLISH_UNIT_ASSERTIONS_PASS: 230 keys` (EN/HI parity, template interpolation, `getPolicyVisualMeta`, Hindi `getMitraPreviewReply`).
- **`npx.cmd expo-doctor`:** **PASS** — `20/20 checks passed. No issues detected!`.
- **Android Bundle Export (`npx.cmd expo export --platform android --output-dir _tmp_dist`):** **PASS** — `3408` modules + `9` assets bundled cleanly to `_expo/static/js/android/index-3c38a45e117f00566225e322e66ed9cd.hbc` (`6.3MB`). `_tmp_dist` deleted after check.
- **Secret Scan (`App.js`, `src/**/*.js`):** **PASS** — `0` matches for `sb_secret_`, `SERVICE_ROLE`, `GEMINI_API`, or `RAZORPAY_KEY`.
- **Git Preservation Check (`git diff --name-only DESIGN.html supabase/migrations/`):** **PASS** — empty output (`DESIGN.html` and `202612010001`–`0004` untouched).

---

## 7. Manual Android Test Checklist (For User Verification in Expo Go)

Run `npx.cmd expo start -c --lan` and verify on your Android phone:
1. **Language Switch → Full App Update:** Open **Profile → Language**, select **हिंदी (Hindi)** → confirm sheet closes after saving and all 5 tab labels, Home, Plans, Mitra AI, Policies, Profile, modals, and `SampleReceiptSheet` switch immediately to Hindi with zero clipped Devanagari text.
2. **Language Persistence Across Restart:** Force-close Expo Go completely, reopen the app, wait for session restore → confirm the app opens directly in **हिंदी (Hindi)** (persisted in Supabase `profiles.preferred_language`). Switch back to **English** and confirm immediate restoration + persistence.
3. **Rapid Tap & Offline Error Handling:** Turn Airplane Mode ON, try toggling **Language** or **Premium reminders** → confirm an error banner displays and the saved state label does **not** falsely change. Turn internet back ON and retry.
4. **Reminder Preference Persistence:** Toggle **Premium reminders** (`Off` ↔ `In-app (Demo)`), pull to refresh and restart Expo Go → confirm the toggled state reloads accurately.
5. **Visual Audit (All 5 Tabs):** Verify rounded circular policy/plan emblems, elevated `e-Services` tiles, crisp `BrandLogo` badges, no overlapping bottom nav when Android keyboard opens in `Mitra AI` / `Plans` / `NomineesSheet`, and clean `<Slider>` dragging in `PlanDetailSheet`.

**Stopped cleanly after Milestone 3.7.1.** No Milestone 4 features started.
