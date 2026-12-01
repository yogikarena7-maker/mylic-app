# MyLIC — Phase 2, Milestone 1 Report (Environment Setup)

**Status:** Complete (awaiting developer approval & Android Expo Go visual confirmation)  
**Target Phase:** Phase 2 · Milestone 1 (Setup)

---

## 1. Summary of Work Completed

1. **Workspace Inspection:** Verified no pre-existing Expo app or Git repository existed. Preserved all existing files untouched (`DESIGN.html`, `MyLIC_30_Day_Build_Plan (1).pdf`, `MyLIC_Phase_1_Master_Prompt.md`, `prompt(2).md`, `docs.zip`, and `docs/phase-1/*`).
2. **Expo + JavaScript App Setup:** Scaffolded Expo SDK `~58.1.0` (`blank` JavaScript template, `react 19.3.0`, `react-native 0.88.1`) in the workspace root (`package.json`, `app.json`, `App.js`, `index.js`, `assets/`).
3. **NativeWind v4 Configuration:** Verified compatibility with SDK 58 (`nativewind@4.2.7`, `tailwindcss@^3.4.17`, `react-native-reanimated@4.7.1`, `react-native-worklets@0.13.0`). Configured `tailwind.config.js` with exact `DESIGN.html` `lic-*` and `gold-*` colour tokens, `global.css`, `babel.config.js`, and `metro.config.js` (`disableTypeScriptGeneration: true`).
4. **Maintainable Folder Structure & Welcome Screen:** Created `src/components/`, `src/lib/supabase.js`, `src/screens/WelcomeScreen.js`, `src/theme/colors.js`, and `src/utils/`. Built a basic navy-and-gold **MyLIC** welcome screen displaying the academic non-affiliation notice and Supabase placeholder status.
5. **Supabase Client Preparation:** Configured `src/lib/supabase.js` using `@supabase/supabase-js` and `@react-native-async-storage/async-storage`, reading `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` from `.env` with safe non-crashing placeholder handling (no service-role key anywhere in client code; no database tables created yet).
6. **Git Initialization & `.gitignore`:** Initialized Git repository on `main`, configured `.gitignore` to exclude `.env`, `.env.*` (keeping `!.env.example`), `node_modules/`, `.expo/`, build outputs, and keystore/credential files.
7. **Verification:**
   - `npx.cmd expo-doctor` initially flagged missing direct peer `react-native-worklets`; resolved via `npx.cmd expo install react-native-worklets`, after which `npx.cmd expo-doctor` passed **20/20 checks**.
   - Android Hermes Metro bundle compiled cleanly via `npx.cmd expo export --platform android --output-dir _tmp_dist` (`3326` modules bundled with exit code `0`, zero compilation errors; temporary `_tmp_dist` removed afterward).
   - Expo dev server started cleanly on `http://localhost:8081`.
   - *Device Note:* No physical Android device/`adb` is connected directly to this PC environment, so scanning the QR code in **Expo Go** on the student developer's Android phone is pending manual on-device confirmation.

---

## 2. Installed Packages & Versions

| Package | Version | Purpose |
|---|---|---|
| `expo` | `~58.1.0` | Expo SDK 58 core framework |
| `react` | `19.3.0` | React runtime |
| `react-native` | `0.88.1` | React Native runtime |
| `expo-status-bar` | `~58.0.5` | Native status bar control |
| `nativewind` | `4.2.7` | Tailwind styling for React Native |
| `tailwindcss` *(dev)* | `^3.4.17` | Tailwind v3 CSS compiler |
| `react-native-reanimated` | `4.7.1` | Required peer for NativeWind v4 CSS interop |
| `react-native-worklets` | `0.13.0` | Direct peer dependency required by Reanimated |
| `react-native-safe-area-context` | `~5.11.1` | Android safe-area handling |
| `react-native-svg` | `15.16.0` | Vector icon rendering for Lucide |
| `lucide-react-native` | `^1.85.0` | Lucide icon set matching `DESIGN.html` |
| `@supabase/supabase-js` | `^2.120.0` | Supabase Auth & Postgres client |
| `@react-native-async-storage/async-storage` | `2.2.0` | Persistent local session storage |

---

## 3. Strict Boundary Check

- [x] Five full app tabs NOT built yet.
- [x] Authentication NOT implemented yet.
- [x] Database tables NOT created yet.
- [x] Gemini / Razorpay NOT integrated yet.
- [x] Milestone 2 NOT started.
- [x] `DESIGN.html` and `docs/phase-1/` NOT modified.

---

## 4. Exact Next Step

1. Scan the Expo QR code (or connect to `http://localhost:8081` / `npx.cmd expo start --tunnel`) in **Expo Go** on your Android phone to confirm the MyLIC welcome screen renders visually.
2. Create your Supabase Free Tier cloud project and add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to `.env`.
3. Approve **Milestone 2** (Supabase schema SQL, tightened RLS policies, signup auto-seed trigger for 3 synthetic policies + 2 nominees, and 8 sample plans seed).
