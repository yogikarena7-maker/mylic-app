# MyLIC Milestone 4.5 — Mobile Mitra AI Integration

> **Scope (Mission 4.5 Historical Record):** Mission 4.5 itself was executed locally before deployment.
>
> **Mission 4.6 Update:** Subsequently, `mitra` v4 (`gemini-3.5-flash-lite`) and Migration `0005` + `10`-doc/`19`-chunk corpus were deployed remotely, `ChatBubble.js` was polished with zero-dependency Markdown rendering (`src/utils/markdownParser.js`) and Android flex-shrink wrapping fixes, and live Android E2E testing was performed. See [`milestone-4-final-report.md`](milestone-4-final-report.md).

---

## 1. Mission Objective

Connect the React Native **Mitra AI** chat screen (`src/screens/MitraScreen.js`) to the `supabase/functions/mitra` Edge Function contract while preserving `DESIGN.html`, the five-tab UI, Mukta typography, English/Hindi language support, and all completed Milestone 1–3 functionality.

## 2. Existing Mobile Architecture Inspected

- Navigation & State: `App.js` (`AppNavigator` renders `<MainAppShell />` only when authenticated `session` exists), `src/navigation/MainAppShell.js` (holds in-memory `mitraMessages` array; no DB persistence).
- Supabase & Auth: `src/lib/supabase.js` (`supabase`, `isSupabaseConfigured`), `src/context/AuthContext.js` (`session`, `user`, `isConfigured`).
- Language: `src/context/LanguageContext.js`, `src/hooks/useTranslation.js`, `src/i18n/translations.js`.
- Mitra UI & Preview: `src/screens/MitraScreen.js`, `src/components/mitra/ChatBubble.js`, `src/utils/mitraPreview.js`.

## 3. Backend Request & Response Contract (`supabase/functions/mitra/handler.ts`)

- **Request:** `POST` with `Authorization: Bearer <session.access_token>`, JSON `{ message: string (1..2000 trimmed), language?: "en" | "hi" }`.
- **Success (`200`):** `{ success: true, answer: string, sources: [{ title, source_url, language, category, verification_status }], grounded: boolean }`.
- **Error (`4xx`/`5xx`):** `{ success: false, error: { code, message } }`.

## 4. Files Changed

- **Created:**
  - `src/utils/mitraResponse.js` — Pure validation (`validateMitraMessage`), URL sanitization (`sanitizeSourceUrl`), source deduplication (`normalizeMitraSources`), success normalization (`normalizeMitraSuccessResponse`), and Supabase error mapping (`extractSupabaseFunctionError`, `mapBackendErrorCode`).
  - `src/services/mitraService.js` — `askMitraAssistant()` service reusing the caller-supplied authenticated `supabase` client with `30,000 ms` timeout enforcement.
  - `scripts/test-mobile-mitra-integration.mjs` — Mocked mobile contract, error mapping, source sanitization, and static security test suite.
  - `docs/development/milestone-4.5-mobile-mitra-integration.md` — This integration & verification report.
- **Modified:**
  - `src/screens/MitraScreen.js` — Wired `sendMessage` and suggestion chips through `askMitraAssistant`, added `inFlightRef` duplicate-send lock, inline error retry (`handleRetryPress`), safe `Linking.openURL` source tap (`handleSourcePress`), and isolated `!isConfigured` offline preview mode (`isPreview: true`).
  - `src/components/mitra/ChatBubble.js` — Added grounded badge (`item.grounded && sources.length > 0`), wrapped clickable/non-clickable source chips, local preview badge (`item.isPreview`), and error bubble Retry CTA (`item.isError`).
  - `src/i18n/translations.js` — Added English and Hindi translations for Mitra send/loading labels, grounded/preview badges, source chips, and localized error messages.

## 5. Service-Layer Design & Authentication Handling

- `MitraScreen.js` reuses the single `supabase` client exported by `src/lib/supabase.js` and `session` from `useAuth()`.
- No duplicate Supabase client, no service-role key, no Gemini API key, and no client-supplied `user_id` or model overrides exist in mobile code.
- If `isConfigured` is `true` and `session?.user?.id` / `session?.access_token` is missing, `askMitraAssistant()` returns `UNAUTHENTICATED` without invoking the Edge Function.

## 6. Response Normalization, Source Rendering & Grounded vs. Policy-Only Behavior

- **RAG-Grounded (`grounded: true`, `sources.length > 0`):** Displays assistant response, emerald `"Grounded in curated references"` indicator, and wrapped `sources` chips. Sources with valid `https:`/`http:` URLs open safely via `Linking.openURL` inside `try/catch`; others render as non-interactive chips. Duplicate sources are removed and `javascript:`/`file:` URLs are stripped to `null`.
- **Policy-Only (`grounded: false`, `sources: []`):** Displays assistant answer normally with zero fake citations and no `"Grounded"` badge.
- **Malformed/Empty Responses:** Rejected cleanly and surfaced with a localized generic error + Retry button (never renders `[object Object]` or raw JSON).

## 7. Error Handling, Preview/Offline Behavior & Language Support

- Maps HTTP `400`, `401`, `403`, `429`, `500`, `503`, `FunctionsFetchError`, `AbortError`/timeout, and invalid JSON cleanly to English and Hindi `translations.js` keys.
- **No silent fallback when authenticated:** When `isConfigured === true`, Edge Function failures show the localized error bubble with a Retry button (replacing the failed error card without duplicating the user message) rather than pretending a keyword reply came from Gemini.
- **Local Preview (`!isConfigured` only):** Uses `getMitraPreviewReply` with an explicit `"Local preview · not connected to Gemini"` pill and `sources: []`.

## 8. Loading, Duplicate Prevention & Scrolling UX

- Preserves existing `TypingDot` animation inside `ChatBubble.js`, disables suggestion chips, composer submission, and Send button while `isResponding` is true, guards against rapid double-taps via `inFlightRef.current`, keeps existing `ScrollView` auto-scroll and `KeyboardAvoidingView` behavior intact.

## 9. Verification Results

- **Static Syntax & JSX Checks:** `node --check` passed on `mitraResponse.js`, `mitraService.js`, `translations.js`, and `test-mobile-mitra-integration.mjs`; `@babel/parser` JSX check passed on `MitraScreen.js` and `ChatBubble.js`; `npx.cmd expo export --platform android` verified Metro bundling.
- **Mocked Mobile Integration Suite (`scripts/test-mobile-mitra-integration.mjs`):** `4/4` test groups passed (`0` failed, `0` skipped) — covers validation (`<= 2000` chars), grounded/policy-only/duplicate/unsafe source handling, all HTTP/network/timeout error shapes, unauthenticated gating, secret/RAG hygiene across `src/`, duplicate-send locks, and EN/HI i18n parity.
- **Regressions & Typecheck:**
  - `node --test scripts/test-mitra-edge-function.mjs`: `9/9` passed.
  - `node --test scripts/test-rag-ingestion.mjs`: `11/11` passed.
  - `node --test scripts/test-milestone4-4-verification.mjs`: `7/7` passed.
  - `deno check supabase/functions/mitra/index.ts`: passed (Deno 2.9.8).
- **Android UI Interactive Run & Live Integration (`NOT VERIFIED`):** Live Android emulator/device click-through and live authenticated Edge Function / Gemini / remote RAG execution remain **NOT VERIFIED** under strict local-only restrictions.

## 10. Known Limitations

- Requires Migration `0005` push, Mission `4.2` live corpus ingestion, `GEMINI_API_KEY` Edge secret, and `supabase functions deploy mitra` before real end-to-end answers work on device.
- No offline queue or chat-history DB table (intentional per Milestone 4 design).
