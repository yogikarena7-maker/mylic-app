# MyLIC — Local Development Setup Guide (Milestone 1)

## 1. Prerequisites (Home PC + Android Phone)

- **Operating System:** Windows 10/11 (or macOS/Linux) — *do not use Windows 7 lab PCs, as modern Node and Expo CLI are unsupported there.*
- **Node.js:** `v26.13.1` (verified; LTS `20+` also supported) with `npm` (`11.20.0`).
- **Git:** `2.56+` with configured `user.name` and `user.email`.
- **Android Device:** Physical Android phone with **Expo Go** installed from Google Play Store (connected to the same Wi-Fi network as your PC, or use `--tunnel` if on separate networks).

> **Windows PowerShell Note:** If Windows ExecutionPolicy blocks `npm` or `npx` `.ps1` shims, invoke `npm.cmd` and `npx.cmd` directly (e.g., `npx.cmd expo start`).

---

## 2. Project Structure

```text
LIC APP/
├── App.js                        # Root entry loading global.css & SafeAreaProvider
├── index.js                      # Expo entry registration
├── app.json                      # Expo config (MyLIC, Android package com.mylic.academic)
├── babel.config.js               # Expo + NativeWind v4 Babel preset
├── metro.config.js               # Metro bundler wrapped with withNativeWind
├── tailwind.config.js            # DESIGN.html lic-* & gold-* colour tokens
├── global.css                    # Tailwind base/components/utilities directives
├── package.json                  # JavaScript dependencies (Expo SDK 58)
├── .env                          # Local public env vars (GITIGNORED — never commit)
├── .env.example                  # Safe template for .env
├── .gitignore                    # Excludes .env, node_modules, .expo, build artifacts
├── assets/                       # App icons & splash placeholders
├── src/
│   ├── components/               # Reusable UI components (Milestone 2+)
│   ├── lib/
│   │   └── supabase.js           # Safe Supabase client (public URL & anon key only)
│   ├── screens/
│   │   └── WelcomeScreen.js      # Milestone 1 MyLIC welcome screen
│   ├── theme/
│   │   └── colors.js             # Exported DESIGN.html hex tokens
│   └── utils/                    # Formatting & validation helpers (Milestone 2+)
└── docs/
    ├── phase-1/                  # Approved Phase 1 specifications (9 files)
    └── development/              # Phase 2 developer guides & milestone reports
```

---

## 3. Running the App on Your Android Phone

1. Install dependencies (if cloning fresh):
   ```powershell
   npm.cmd install
   ```
2. Copy `.env.example` to `.env` (already created locally with safe placeholders) and fill in your Supabase public URL and anon/publishable key when ready for Milestone 2:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Start the Expo development server:
   ```powershell
   npx.cmd expo start --port 8081
   ```
   *(If your phone and PC are on restricted Wi-Fi, use `npx.cmd expo start --tunnel`.)*
4. Open **Expo Go** on your Android phone and scan the QR code shown in the terminal.
5. Verify the **MyLIC** navy-and-gold welcome screen renders with zero startup errors.

---

## 4. Verifying Android Bundle Compilation (PC Check)

To verify Metro + NativeWind compilation for Android without a connected device:

```powershell
npx.cmd expo export --platform android --output-dir _tmp_dist
Remove-Item _tmp_dist -Recurse -Force
```
