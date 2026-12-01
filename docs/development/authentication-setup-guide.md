# MyLIC — Authentication Setup & Run Guide

## 1. Prerequisites
- `.env` at project root containing valid `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (never `SUPABASE_SERVICE_ROLE_KEY`).
- `.env.example` kept with placeholder values only.
- Milestone 2 SQL migrations pushed to Supabase (`ytkagcuobuatypecrxuh`) so `public.profiles` and `handle_new_user()` exist.

---

## 2. Supabase Auth Settings Notes
1. **Email Confirmation Toggle:**
   - **Disabled (Recommended for local academic demo):** `supabase.auth.signUp(...)` returns a live `session` immediately, `handle_new_user()` populates `profiles` + 3 synthetic policies + 2 nominees, and the app enters `AuthenticatedHomeScreen`.
   - **Enabled:** `supabase.auth.signUp(...)` returns `session: null`; `SignUpScreen` displays `"Confirm Your Email"` instructions and guides the user to `LoginScreen` after confirming.
2. **Password Reset Redirects:**
   - `ForgotPasswordScreen` triggers `supabase.auth.resetPasswordForEmail(email)`. To open reset links directly inside the mobile app, add a custom URI scheme in `app.json` and register it under Supabase Dashboard → **Authentication → URL Configuration → Redirect URLs**.

---

## 3. Running Locally
```powershell
npm.cmd install
npx.cmd expo-doctor
npx.cmd expo start -c --lan
```
Scan the QR code in **Expo Go** on Android (or use `npx.cmd expo start --tunnel ngrok` if on separate networks).
