# MyLIC — Mission 5.3 EAS Android Development & Preview APK Build Plan

**Document Status:** Planning Only (No Source Code, `package.json`, `app.json`, or `eas.json` Modified)  
**Target Package ID:** `com.mylic.academic`  
**Scope:** Prepare minimal EAS configuration for an Android development/preview `.apk` to unblock interactive Android & `expo-notifications` E2E verification. Do **not** run a production build.

---

## 1. Current Configuration Inspection

- **`package.json`:**
  - `expo`: `~58.1.0`, `react`: `19.3.0`, `react-native`: `0.88.1`, `nativewind`: `4.2.7`
  - `expo-notifications`: `~58.1.11` (includes `app.plugin.js` → `./plugin/build/withNotifications` for Android `POST_NOTIFICATIONS` / notification manifest setup)
  - `expo-font`: `~58.0.12`, `@react-native-async-storage/async-storage`: `2.2.0`
  - **Key Finding:** `expo-dev-client` is **not** installed yet.
    - A **`preview` APK** (`distribution: "internal"`, `android.buildType: "apk"`) works **without** `expo-dev-client` and bundles JS/assets directly into an installable standalone `.apk`.
    - A **`development` client APK** (`developmentClient: true`) requires installing `expo-dev-client` via `npx expo install expo-dev-client` first so Metro hot-reload can connect to the custom native binary.
- **`app.json`:**
  - `android.package`: `"com.mylic.academic"` (must remain unchanged).
  - `plugins`: `["expo-font", "expo-notifications"]`.
  - Optional plugin enhancement (recommended): pass `["expo-notifications", { "color": "#1b2150", "defaultChannel": "mylic-demo-reminders" }]` in `app.json` so Android tray accents match the `DESIGN.html` navy theme and align with `MYLIC_ANDROID_CHANNEL_ID` in `src/utils/reminderPlan.js`.
- **Environment Variables & `.gitignore`:**
  - `.gitignore` excludes `.env`, `.env.*`, `*.apk`, and `*.aab`.
  - Only **public/client-safe** variables (`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`) are required in the Android bundle.
  - **Strict Secret Rule:** `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and any Razorpay secrets must **never** be placed in `.env`, `app.json`, `eas.json`, or EAS build env vars.

---

## 2. Proposed Minimal `eas.json` (Not Written Yet)

```json
{
  "cli": {
    "version": ">= 16.0.0",
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    }
  }
}
```
*(Production profile intentionally omitted/unused per planning boundary: do not start a production build.)*

---

## 3. Native Notification & Plugin Checklist

1. `expo-notifications` (`~58.1.11`) is already listed in `app.json` `"plugins"` and handles Android 13+ `POST_NOTIFICATIONS` permission merging during `expo prebuild` on EAS servers.
2. `reminderService.js` creates Android channel `mylic-demo-reminders` at runtime (`setNotificationChannelAsync`) and requests permission strictly when the user toggles **Premium reminders** On in `ProfileScreen`.
3. No custom `android/` native folder is needed locally; EAS managed workflow runs `prebuild` cleanly in the cloud.

---

## 4. Implementation Steps (Awaiting Approval)

1. **Optional Dev Client (choose build mode):**
   - For **standalone `preview` APK** (fastest for Mission 5.3 E2E testing without needing Metro running): **no new npm packages needed**.
   - For **`development` client APK** (with live Metro reload): run `npx.cmd expo install expo-dev-client`.
2. **Create `eas.json`** at project root with the `development` and `preview` APK profiles above.
3. **Optionally enrich `expo-notifications` plugin props** in `app.json` (`color: "#1b2150"`, `defaultChannel: "mylic-demo-reminders"`).
4. **Configure public Supabase env vars in EAS** (never service-role or Gemini keys) or ensure `.env` is excluded from Git and supplied via `eas env:create`.
5. **Run `npx.cmd expo-doctor` / `npx.cmd expo config --type public`** to validate config before triggering cloud build.

---

## 5. Exact Commands (For Execution After Approval)

```powershell
# 1. Install or run EAS CLI and authenticate
npm install -g eas-cli
eas login

# 2. Initialize / link EAS project (updates app.json extra.eas.projectId)
eas init

# 3. Configure ONLY public client-safe Supabase variables for preview/development builds
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "<YOUR_SUPABASE_URL>" --environment preview --visibility plaintext
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<YOUR_SUPABASE_ANON_KEY>" --environment preview --visibility plaintext

# 4. Build standalone Android APK (preview profile; no production build)
eas build --platform android --profile preview
```

### Installing & Testing the Built APK
1. Download the `.apk` from the EAS build URL directly onto the Android device (or install via `adb install <downloaded>.apk` if ADB is installed).
2. Execute the 6-workflow checklist in [mission-5.3-android-verification.md](file:///c:/PROJECTS/LIC%20APP/docs/development/mission-5.3-android-verification.md), verifying:
   - `create_synthetic_demo_policy` + Mission 5.2 `pay` (`simulated_demo`)
   - `AsyncStorage` cold-restart Mitra chat persistence & multi-account isolation
   - Home Notifications, Policy Statement & Share
   - `expo-notifications` OS permission grant/denial, 7-day & 1-day local schedules, payment rescheduling, and logout cancellation.
