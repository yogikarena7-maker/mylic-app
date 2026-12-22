# MyLIC — Mission 5.4B Admin Web Application Foundation Report

**Date:** 2026-12-04  
**Directory:** `admin-web/` (Strictly isolated from Expo root app)

---

## 1. Architecture & Dependencies

- **Stack:** React `19.0.0`, Vite `6.4.6` (`@vitejs/plugin-react`), JavaScript, Tailwind CSS `3.4.17`, React Router `7.5.0`, `@supabase/supabase-js` `2.95.0`, `lucide-react`.
- **Windows Build Fix (`@rollup/wasm-node`):** Native `@rollup/rollup-win32-x64-msvc` (`rollup.win32-x64-msvc.node`) was blocked by Windows Application Control policy. Configured `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.35.0" }` inside `admin-web/package.json` cleanly, resulting in a verified Vite production build (`1772 modules transformed`, `0` errors).
- **Files Created:**
  - `admin-web/package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `.env.example`, `.gitignore`
  - `admin-web/src/styles/index.css`
  - `admin-web/src/lib/supabase.js`, `admin-web/src/lib/formatters.js`, `admin-web/src/lib/adminAuthHelpers.js`
  - `admin-web/src/context/AdminAuthContext.jsx`
  - `admin-web/src/components/` (`AdminLayout.jsx`, `AdminSidebar.jsx`, `AdminHeader.jsx`, `ProtectedRoute.jsx`, `StatCard.jsx`, `DataTable.jsx`, `LoadingState.jsx`, `EmptyState.jsx`, `ErrorState.jsx`)
  - `admin-web/src/pages/LoginPage.jsx`, `admin-web/src/App.jsx`, `admin-web/src/main.jsx`

---

## 2. Authentication & Security Flow

1. `LoginPage` authenticates via `supabase.auth.signInWithPassword({ email, password })`.
2. Immediately after sign-in (and on session restoration/token refresh), `AdminAuthContext` calls `verifyAdminSessionWithClient` -> `supabase.rpc("get_admin_session_status")`.
3. Only if `is_admin === true` AND `user_id === session.user.id` does the user enter protected routes.
4. Any ordinary customer (`is_admin === false`), inactive admin, or RPC error immediately triggers `supabase.auth.signOut()` and renders:  
   **`"Access Denied — Administrator privileges required."`**
5. `admin-web/.env.example` permits **only** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Zero `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or Razorpay secret values exist in source or `admin-web/dist/`.

---

## 3. Running `admin-web` Locally

```powershell
# 1. Create admin-web/.env from admin-web/.env.example with ONLY public URL & anon/publishable key
Copy-Item admin-web\.env.example admin-web\.env

# 2. Start Vite dev server (only after Migration 0007 is approved & applied + admin user provisioned)
npm.cmd run dev --prefix "c:\PROJECTS\LIC APP\admin-web"
```
