# MyLIC — Authentication Test Results

> **Rule:** Only tests actually executed are marked `PASS`. Tests requiring remote Milestone 2 table deployment or physical phone interaction are honestly marked `PENDING`.

---

## 1. Executed Checks (Local & Live Auth API)

| Test | Category | Result | Observed Evidence |
|---|---|---|---|
| `expo-doctor` | Diagnostics | **PASS** | `20/20 checks passed. No issues detected!` |
| `expo export --platform android` | Build / Export | **PASS** | Bundled `3362` modules + 7 `Mukta` `.ttf` assets to Android `.hbc` (`6.1MB`), exit code `0` |
| Bundle & source secret scan | Security | **PASS** | `BUNDLE_SECRET_HITS: 0` across `.hbc`, `App.js`, `app.json`, `src/`; `git check-ignore -v .env` confirmed |
| Cleared-cache Expo dev server | Runtime Launch | **PASS** | `npx.cmd expo start -c --port 8082` served `HTTP 200` |
| `validateEmail` (empty, invalid, valid) | Unit / Validation | **PASS** | 3/3 assertions passed |
| `validateFullName` (empty, 1 char, valid) | Unit / Validation | **PASS** | 3/3 assertions passed |
| `validatePassword` (empty, `<6` signup, valid) | Unit / Validation | **PASS** | 3/3 assertions passed |
| `validateConfirmPassword` (mismatch, match) | Unit / Validation | **PASS** | 2/2 assertions passed |
| Live `signInWithPassword` unknown user | Live Supabase Auth | **PASS** | Rejected cleanly with auth error (no crash) |
| Live `getSession()` unauthenticated | Live Supabase Auth | **PASS** | Returned `session: null` without error |

---

## 2. Pending Checks (Blocked on Milestone 2 Remote Migration Push & Physical Phone)

| Scenario | Status | Why Pending |
|---|---|---|
| Full Signup → DB trigger (`profiles` + 3 policies + 2 nominees) → `AuthenticatedHomeScreen` | **PENDING** | Awaits `supabase db push` to `ytkagcuobuatypecrxuh` |
| Valid Login → `profiles` fetch (`full_name`, `Demo Profile`) → Logout | **PENDING** | Awaits `supabase db push` & test account creation |
| Session persistence across Expo Go app restart | **PENDING** | Requires physical Android phone / Expo Go interactive session |
| Cross-user profile isolation from mobile UI | **PENDING** | Awaits `supabase db push` |
| Android soft keyboard avoidance & touch check on phone | **PENDING** | Requires physical Android phone inspection |
