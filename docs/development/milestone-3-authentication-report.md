# MyLIC — Milestone 3 Authentication Report

**Status:** **PARTIALLY COMPLETE** *(All authentication UI, `AuthContext`/`useAuth`, `AppState` session auto-refresh, profile integration, `Mukta` typography, `expo-doctor` `20/20`, and Android Hermes bundle export (`3362` modules, `0` bundle secrets) are complete and verified. Live signup/login/profile DB runtime tests require Milestone 2 migrations to be pushed to `ytkagcuobuatypecrxuh` first.)*

---

## 1. Authentication Architecture

- **Client Configuration (`src/lib/supabase.js`):**
  - Uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` only (no service-role key).
  - Persists sessions via `@react-native-async-storage/async-storage` (`persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`).
  - Registers a single React Native `AppState` listener calling `supabase.auth.startAutoRefresh()` on `"active"` and `stopAutoRefresh()` otherwise.
- **Central Session & Profile State (`src/context/AuthContext.js` + `src/hooks/useAuth.js`):**
  - Restores session on startup via `supabase.auth.getSession()` while `LoadingScreen` prevents flashing `WelcomeScreen`.
  - Subscribes to `supabase.auth.onAuthStateChange(...)` and unsubscribes on unmount.
  - Automatically fetches the signed-in user's own `public.profiles` row (`eq('id', userId).single()`). Never creates a fake client-side profile if missing; surfaces a clear retry banner instead.
  - Clears `session`, `profile`, and `profileError` immediately on `signOut()`.

---

## 2. Screens & Components Implemented

| File | Role |
|---|---|
| `src/components/AppButton.js` | Accessible rounded-2xl button (`primary`, `secondary`, `outline`, `danger`) with loading spinner & duplicate-tap lock |
| `src/components/AppInput.js` | Labelled input with inline validation error & password visibility toggle |
| `src/components/BrandHeader.js` | Navy `lic-900` header with `ShieldCheck` mark, `MyLIC`, `योगक्षेमं वहाम्यहम्`, gold divider, and optional back button |
| `src/components/LoadingScreen.js` | Branded loading view during font loading & session restoration |
| `src/components/AcademicFooter.js` | Explicit Academic Prototype / Non-Affiliation disclaimer |
| `src/utils/validation.js` | Shared email, full name, password, confirm password, and Supabase auth error mappers |
| `src/screens/WelcomeScreen.js` | Preserved navy/gold Welcome screen with `Login` & `Create Account` actions |
| `src/screens/LoginScreen.js` | Email/password sign-in, validation, error state, Forgot Password & Sign Up links |
| `src/screens/SignUpScreen.js` | Full name/email/password/confirm sign-up passing `full_name` metadata; supports both auto-confirm and email-verification-required states |
| `src/screens/ForgotPasswordScreen.js` | Password reset request with neutral confirmation message and native deep-link setup note |
| `src/screens/AuthenticatedHomeScreen.js` | Temporary authenticated landing showing real `profile.full_name`, `profile_badge_label` (`Demo Profile`), `demo_customer_code`, retry state, and `Log out` |

---

## 3. Known Limitations

1. **Live DB Trigger & Profile Runtime Pending Migration Push:** Because Milestone 2 migrations are not yet pushed to `ytkagcuobuatypecrxuh`, `SignUpScreen` DB trigger seeding and `AuthenticatedHomeScreen` profile fetching have not yet executed against live Postgres tables.
2. **Password Reset Deep Link:** `resetPasswordForEmail()` submits the email request, while completing an in-app password reset requires configuring a native deep-link redirect URL (`scheme` + Supabase Auth Redirect URLs) in a later polish step.
3. **Physical Device Expo Go Verification:** Verified locally via `expo-doctor`, Android `.hbc` export, and Metro HTTP 200; visual inspection on a physical Android phone requires scanning the local Expo QR code.
