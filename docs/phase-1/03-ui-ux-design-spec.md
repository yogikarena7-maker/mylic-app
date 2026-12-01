# MyLIC — UI/UX Design Specification

> **Visual Source of Truth:** [DESIGN.html](../../DESIGN.html)  
> Do not alter the colour palette, typography, five-tab bar order, rounded-card geometry, or visual hierarchy without explicit approval.

---

## 1. Design Principles & Visual Identity

1. **Trustworthy & Calm Hierarchy:** Deep indigo-navy hero headers (`lic-800`–`lic-900`) paired with light `#f6f8fc` canvas and crisp white `rounded-3xl` (`24px`) cards.
2. **Gold Heritage Accents:** Warm gold (`gold-300`, `gold-400`, `gold-500`) used sparingly for accent dividers, active progress bars, Mitra AI highlights, and tagline accents.
3. **Bilingual-Ready Typography:** `Mukta` font supports both Latin (`sans`) and Devanagari (`deva`) scripts seamlessly.
4. **Thumb-Friendly Mobile Ergonomics:** Bottom-tab navigation with an elevated central **Mitra AI** orb and bottom-sheet modals (`rounded-t-[28px]`) for drill-downs instead of deep multi-page stacks.
5. **Academic Honesty in UI:** Visual polish must coexist with transparent prototype/demo disclaimers (never mimicking an official live LIC portal).

---

## 2. Exact Design Tokens (Extracted from `DESIGN.html`)

### 2.1 Color Palette

| Token | Hex | Usage in Prototype |
|---|---|---|
| `lic-50` | `#eff1fa` | Active nav pill, secondary CTA surfaces (`Auto-pay`, `Ask Mitra`), profile icon tiles, estimator result box |
| `lic-100` | `#dde1f3` | Mitra suggestion chip border, dashed `"Add existing policy"` border |
| `lic-600` | `#3d4a9a` | Hero gradient end, `"See all"` link, category micro-labels, slider accent, progress bar start |
| `lic-700` | `#323e86` | Primary solid buttons (`Pay with UPI`, `Buy now`, Send), active nav text, active filter pill |
| `lic-800` | `#272f6b` | Hero gradient start, Mitra orb inner circle, Mitra header end, key monetary figures |
| `lic-900` | `#1b2150` | Screen header titles, splash gradient start, Mitra header start, Insight card start |
| `gold-300` | `#f4cb7c` | Sanskrit motto text (`योगक्षेमं वहाम्यहम्`) on splash/hero, Mitra insight eyebrow |
| `gold-400` | `#eaa72c` | Mitra sparkles icon, notification dot, orb gradient stop, progress bar end, gold accent bar |
| `gold-500` | `#cf8f14` | Reserved deep gold accent |
| App Canvas | `#f6f8fc` | Main scrollable screen background |
| Card Surface | `#ffffff` | Cards, list containers, bottom sheets, bottom nav bar |
| Text Primary | `#0f172a` (`slate-900`) | Plan titles, headings |
| Text Secondary | `#475569` / `#64748b` (`slate-600`/`500`) | Descriptions, subtitles, labels |
| Status Amber | `amber-50/100/600/700` | `Due soon` badges & highlight card |
| Status Emerald | `emerald-100/400/500/700` | `In force` badges, `Demo Profile` badge (replacing `DESIGN.html`'s `KYC verified`), online dot, benefit checkmarks |

### 2.2 Category Card Gradients (from `PLANS`)

- Whole Life (`umang`): `from-lic-700 to-lic-600`
- Whole Life (`utsav`): `from-violet-600 to-indigo-500`
- Endowment (`anand`): `from-amber-500 to-gold-400`
- Endowment (`labh`): `from-emerald-600 to-emerald-500`
- Term (`techterm`): `from-sky-600 to-cyan-500`
- Child (`amritbaal`): `from-pink-500 to-rose-400`
- Pension (`shanti`): `from-teal-600 to-teal-500`
- ULIP (`index`): `from-orange-500 to-amber-400`

### 2.3 Typography & Icons

- **Font Family:** `Mukta` (`400` Regular, `500` Medium, `600` SemiBold, `700` Bold, `800` ExtraBold), bundled via `@expo-google-fonts/mukta` (or local `.ttf` assets) with system sans-serif fallback.
- **Icons:** Lucide icon set (`lucide-react-native`), matching exact icon names used in `DESIGN.html` (e.g., `house`, `shield-check`, `sparkles`, `file-text`, `circle-user-round`, `wallet`, `bell`, `calculator`, `qr-code`).

---

## 3. Navigation Structure & Tab Order

### 3.1 Primary 5-Tab Bottom Navigation (Locked Order)

Floating rounded-`26px` white bar anchored above Android navigation inset:

| Order | Tab ID | Visible Label | Lucide Icon | Special Treatment |
|---|---|---|---|---|
| 1 | `home` | **Home** | `house` | Active: `lic-700` text + `lic-50` pill background |
| 2 | `plans` | **Plans** | `shield-check` | Active: `lic-700` text + `lic-50` pill background |
| 3 | `mitra` | **Mitra AI** | `sparkles` | Elevated (`-mt-7`), `56×56` (`w-14 h-14`) circular orb (`#eaa72c → #3d4a9a → #8e9be0`), `lic-800` core, `gold-400` icon |
| 4 | `policies` | **Policies** | `file-text` | Active: `lic-700` text + `lic-50` pill background |
| 5 | `profile` | **Profile** | `circle-user-round` | Active: `lic-700` text + `lic-50` pill background |

### 3.2 Necessary Supporting Screens (Not in `DESIGN.html`, Required by Auth/Architecture)

Because `DESIGN.html` jumps straight to an already signed-in persona (`Arjun Sharma`) while the build plan requires **Supabase Auth** (`FR-001`–`FR-003`), two minimal supporting screens precede the 5-tab navigator:
1. **Login Screen (Supporting):** Deep `lic-900`–`lic-700` top brand header (reusing Splash logo + `MyLIC` + `"Academic Prototype"` badge), white `rounded-t-[28px]` form container with `Email`, `Password` (show/hide toggle), **Sign In** button (`lic-700`), link to **Create Demo Account**, and optional helper text for the seeded demo credentials.
2. **Register Screen (Supporting):** Matching header + `Full Name`, `Email`, `Password`, **Create Account** button (`lic-700`), inline Academic/Synthetic Data notice, and link back to **Sign In**.

---

## 4. Global Components & Shared Patterns

1. **Splash Screen:** `from-lic-900 via-lic-800 to-lic-700`, white `rounded-3xl` logo card, `योगक्षेमं वहाम्यहम्` (`gold-300`), `"Your welfare is our responsibility"`, `"MyLIC"`, `"Academic Prototype · Not Affiliated with LIC"` note, bottom gold gradient bar. Transitions smoothly once auth session state resolves.
2. **Standard Screen Header (`Header`):** Top safe-area padding, muted subtitle (`12px`, `slate-500`), bold `lic-900` title (`24px`), right-aligned rounded-xl app logo mark (`40×40`).
3. **Bottom Sheet Modal (`sheet` + `scrim`):** `lic-900/50` backdrop scrim, white `rounded-t-[28px]` sheet up to `88%` viewport height, centered `w-10 h-1.5` drag handle, scrollable body, hardware back-button / scrim-tap dismissal. Used for **Plan Detail**, **Policy Detail / Sample Receipt**, **Payment Demo / Checkout**, **Nominees**, and **Placeholder Info Modals**.
4. **Toast / Feedback Banner:** Pill notification (`bg-slate-900 text-white rounded-full`) for non-blocking confirmations; inline error banners with **Retry** for network failures.
5. **Academic Prototype Badge/Disclaimer:** Shown subtly on Home/Profile footer and inside Estimators/Receipts so evaluators immediately see demo boundaries.

---

## 5. Screen-by-Screen Specifications

### 5.1 Screen 1 — `Home` (`FR-005`–`FR-008`)

- **Purpose:** Give the authenticated demo customer an instant overview of total demo cover, earliest upcoming premium due, quick service shortcuts, AI insight, and popular plans.
- **Sections & Displayed Data:**
  1. **Hero Banner (`from-lic-800 via-lic-700 to-lic-600`, `rounded-b-[32px]`):**
     - Top bar: App mark + `MyLIC` + `योगक्षेमं वहाम्यहम्` + Notification bell button (shows indicator dot; tapping opens a simple **Demo Notifications / Due Summary** sheet instead of a dead button).
     - Greeting: `"Namaste,"` + `<User Full Name>` (from `profiles`, not hardcoded `"Arjun Sharma"`).
     - Cover figure: `"Your family is protected for (Demo)"` + dynamically summed `₹XX,XX,XXX` across active `policies`.
     - Status pills: `"<N> active policies"` (dynamic count) and **`"Demo Profile"`** (replacing `DESIGN.html`'s `"KYC verified"` pill — never implying real KYC verification).
     - Bottom `6px` gold gradient strip.
  2. **Overlapping Premium Due Card (`-mt-16`):**
     - Pulls the user's soonest due policy (`order by next_due_date asc`).
     - Eyebrow: Clock icon + dynamically calculated `"Premium due in <X> days"` (or `"Due today"` / `"Overdue by <X> days"` — **never hardcoded `"16 days"`**).
     - Plan name, masked policy number + formatted due date, right-aligned amount (`₹XX,XXX`).
     - Primary button (`lic-700`): **Pay (Demo / Test)** (`FR-023` / `FR-024`).
     - Secondary button (`lic-50`): **Auto-pay** → opens an informational modal explaining NACH auto-debit is simulated/out of scope in this prototype.
     - *Empty state (0 policies):* Displays `"No upcoming demo premiums"` with CTA `"Explore Plans"`.
  3. **e-Services 4×3 Grid (12 Tiles):**
     - Preserves all 12 labels and Lucide icons from `DESIGN.html`: `Pay Premium`, `Policy Status`, `Policy Loan`, `Revival Quote`, `Claim Status`, `Bonus Status`, `Premium Calendar`, `Paid Certificate`, `Agent Locator`, `Branch Locator`, `Doctor Locator`, `Complaint`.
     - **Behaviour:** `Policy Status` switches to `Policies` tab; `Pay Premium` triggers payment sheet for next due policy; `Premium Calendar` & `Paid Certificate` open read-only summary sheets derived from the user's demo policies (if time permits) or clearly labelled `"Prototype Demo"` info modals; remaining external-insurer tiles open a clean modal explaining the real LIC workflow and noting that live insurer lookup is outside academic scope.
  4. **Mitra AI Insight Card (`from-lic-900 to-lic-700`):**
     - Sparkles eyebrow `"Mitra AI insight"`, illustrative cover-gap message (computed if income is set, or clearly marked `"Sample Insight"`), `"Tap to ask Mitra about term cover →"`. Tapping switches to `Mitra AI` and sends `"Is my life cover enough?"`.
  5. **Popular Plans Horizontal Carousel:**
     - Header `"Popular plans"` + `"See all"` (navigates to `Plans`).
     - Horizontal snap cards (`w-56`, top 5 plans from Supabase). Tapping opens the **Plan Detail Sheet**.
  6. **Heritage & Academic Disclaimer Card:**
     - Preserves the gold-bordered card (`योगक्षेमं वहाम्यहम्` + `ज़िंदगी के साथ भी, ज़िंदगी के बाद भी` + clear line `"Academic internship prototype · Sample data only · Not affiliated with LIC of India"`).
- **UI States:** Loading skeleton for hero/due card; Offline retry banner; Empty policies card.

---

### 5.2 Screen 2 — `Plans` (`FR-009`–`FR-013`)

- **Purpose:** Browse, search, and filter the 8 life insurance sample plans and launch the Plan Detail & Illustrative Estimator sheet.
- **Sections & Displayed Data:**
  1. **Header:** `"Explore plans"` / `"Find the right protection"`.
  2. **Search Bar:** Search icon + text input (`placeholder="Search Jeevan Umang, Tech-Term…"`), with clear (`X`) button when non-empty. Matches `name`, `plan_number`, `category`, or `summary`.
  3. **Category Filter Pills:** Horizontal scroll (`All`, `Endowment`, `Whole Life`, `Term`, `Child`, `Pension`, `ULIP`). Active pill `bg-lic-700 text-white`.
  4. **Plan Cards List:** Each card displays gradient icon tile (`48×48`), category eyebrow + `Plan <no>`, plan title, 2-line summary, and `chevron-right`.
- **Plan Detail Bottom Sheet (`openPlan`):**
  - Gradient hero card with close `X`, icon, `Plan <no> · <cat>`, plan title, summary line.
  - 3-column stat grid: `Min age`, `Max age`, `Term`.
  - `Key benefits`: Emerald check-circle bullet list (`perks`).
  - **Source & Verification Pill:** Displays `Source: <source_label> · Verified: <last_verified>` (or `"Prototype sample — verify against official LIC brochure"`).
  - **Illustrative Premium Estimator** (shown when `demo_rate > 0`; hidden for `Shanti` & `Index Plus` just like `DESIGN.html`):
    - Sliders: `Age` (`18–55`, default `30`), `Sum Assured` (`₹2L–₹50L`, or `₹2L–₹200L` for `Term`, default `₹10L` or `₹100L`).
    - Result box (`bg-lic-50`): `"Estimated yearly premium"` + formatted INR value using `sa / 1000 * demo_rate * (1 + (age - 25) * 0.035)` + prominent badge **`Illustrative academic calculation — not an official LIC premium quotation`**.
  - **Footer Actions:**
    - `Ask Mitra` (`lic-50`) → closes sheet, navigates to `Mitra AI`, sends `"Tell me about <plan.name>"`.
    - `Buy now` (`lic-700`) → opens a clear **Demo Notice Modal** (`"Online policy issuance is not live in this academic prototype. Visit licindia.in or ask Mitra to compare options."`).
- **UI States:** Loading list; Empty search result (`"No plans match. Try asking Mitra AI."` + button to ask Mitra or reset filters); Offline error + Retry.

---

### 5.3 Screen 3 — `Mitra AI` (`FR-018`–`FR-022`)

- **Purpose:** Interactive bilingual-capable AI assistant powered by Gemini via the `mitra` Supabase Edge Function.
- **Sections & Displayed Data:**
  1. **Header (`from-lic-900 to-lic-800`, `rounded-b-[28px]`):** Spinning/accented orb avatar, `"LIC Mitra"`, status dot + `"AI assistant · online"` (changes to `"Offline"` when disconnected), language pill `"EN · हिं"` (tapping can toggle response language hint between English and Hindi/Hinglish).
  2. **Welcome & Disclaimer Banner:** Initial bubble greets the authenticated user by name and states: *"I'm Mitra, an AI study assistant for this MyLIC prototype. I can explain insurance terms, compare the sample plans, and summarize your demo policies (not an official LIC representative)."*
  3. **Chat Transcript (`ScrollView` auto-scrolled):**
     - **User bubble:** Right-aligned `bg-lic-700 text-white rounded-2xl rounded-tr-md`.
     - **AI bubble:** Left-aligned sparkle avatar + `bg-white border-slate-200 rounded-2xl rounded-tl-md`, supporting structured text and optional action buttons (e.g., `"View <Plan>"` opening Plan Sheet).
     - **Typing indicator:** 3 animated dots inside AI bubble while waiting for Edge Function.
  4. **Quick Suggestion Chips:** Horizontal scroll above input:
     - `"Compare Jeevan Umang vs Jeevan Labh"`
     - `"Best plan for my child"`
     - `"When is my next premium?"`
     - `"How do I take a policy loan?"`
  5. **Composer Bar:** Text input (`placeholder="Ask about plans, premiums, claims…"`, `multiline=false`, submit on send), `Mic` button (confirmed behaviour: **displays an honest `"Voice input is not available in this prototype"` notice — no fake listening**), and `Send` button (`arrow-up`, disabled when input empty or request in-flight).
- **UI States:** Sending/typing state; Edge Function rate-limit/timeout error bubble with **Retry** button; Offline composer disabled notice; KeyboardAvoidingView ensuring composer stays above Android keyboard.

---

### 5.4 Screen 4 — `Policies` (`FR-014`–`FR-017`)

- **Purpose:** Display the signed-in user's synthetic demo policies, payment progress, sample receipts, and demo payment/explanation triggers.
- **Sections & Displayed Data:**
  1. **Header:** `"My policies"` / `"<N> active · ₹<Total> demo cover"`.
  2. **Policy Cards List:**
     - Highlight gradient (`from-amber-50 to-white`) for `Due soon` cards.
     - Top row: Status pill (`Due soon` amber or `In force` emerald) + masked/synthetic policy number (`font-mono`).
     - Title: Plan name.
     - 3-column grid: `Sum assured`, `<Mode>` (`Yearly`/`Monthly`) + premium, `Next due` (formatted date).
     - Progress section: `"<paid> of <total> premiums paid"` + `<pct>%` + `lic-600 → gold-400` progress bar.
     - 3-action footer strip:
       - `Pay` → opens **Demo / Razorpay Test Payment Sheet** for this policy.
       - `Receipt` → opens **Sample Demo Receipt Sheet** (shows Policy No., Plan, Paid Amount, Synthetic Receipt ID, Date, and bold `"SAMPLE ACADEMIC RECEIPT — NOT VALID FOR TAX/LEGAL USE"` watermark).
       - `Explain` → switches to `Mitra AI` and sends `"Explain my <plan> policy"`.
     - Tapping card body opens a compact **Policy Detail Sheet** (`FR-016`).
  3. **Bottom Dashed Button (`Add existing policy`):**
     - If `FR-017` (Could-have) is built: opens a simple **Add Demo Policy** sheet (choose from 8 plans, sum assured, mode) explicitly marked `"Adds a synthetic demo policy to your test account"`. If deferred: shows clear info notice.
- **UI States:** Loading skeleton; Empty state (`"No demo policies linked yet"`) with button to seed starter policies or add demo policy; Error + Retry.

---

### 5.5 Screen 5 — `Profile` (`FR-026`–`FR-030`)

- **Purpose:** Manage the signed-in demo account, demo nominees, preferences, prototype disclosures, and logout.
- **Sections & Displayed Data:**
  1. **Header:** `"Profile"` / `"Manage your account"`.
  2. **User Identity Card:** Initials circle (`bg-lic-700`), full name, masked email/phone + synthetic Customer ID, QR icon (tapping shows a clean `"Demo Customer ID"` card modal or info note).
  3. **Settings Menu List (Preserving all 7 `DESIGN.html` rows + Logout):**

| Row | Icon | Value Badge | Prototype Behaviour in Final App |
|---|---|---|---|
| **Nominees** | `users` | `<N> added` | Opens **Nominees Sheet** with real Supabase CRUD (`nominees` table, RLS) (`FR-027`). |
| **KYC & documents** | `file-badge` | `Demo Profile` | Opens informational sheet: states this is a synthetic demo profile and real KYC verification is not performed; real e-KYC requires official LIC/DigiLocker channels (`FR-029`). |
| **Language** | `languages` | `English` / `हिंदी` | Toggles stored `preferred_language` in `profiles` (used as Mitra AI response hint) (`FR-028`). |
| **Biometric login** | `fingerprint` | `Demo Off/Not Set` | Informational sheet noting device biometric lock is not enabled/stored in this academic build (`FR-029`). |
| **Premium reminders** | `bell-ring` | `In-app` / `Off` | Toggles local notification preference (if `FR-025` kept) or states `"Demo UI preference — SMS/WhatsApp not connected"`. |
| **Help & grievance** | `headset` | `Info` | Informational sheet listing official LIC public helpline/website disclaimer & academic project contact (`FR-029`). |
| **Find an agent / branch** | `building-2` | `Info` | Informational sheet explaining live branch/agent directory is outside prototype scope (`FR-029`). |
| **Log out** *(Supporting)* | `log-out` | — | Confirmation prompt → signs out of Supabase Auth and returns to `Login` (`FR-003`). |

  4. **Footer Disclaimer:** Clearly states: *"Independent academic prototype (BCA Semester 6 internship). All customer, policy, and payment records are synthetic demonstration data. Not affiliated with or endorsed by Life Insurance Corporation of India (LIC)."*

---

## 6. Form Validation & Confirmation Patterns

- **Auth Forms:** Inline field errors below inputs (invalid email format, password `< 6` chars, empty full name); disable submit button with spinner during network call.
- **Nominee Form:** Required Name, Relationship (`Spouse`, `Child`, `Parent`, `Other`), Share `%` (`1–100`), validate total nominee shares ≤ 100% before saving.
- **Destructive / Session Actions:** Confirm dialog before **Delete Nominee** or **Log out**.
- **Payment Actions:** Explicit preview of policy number, amount, and `"TEST MODE / SIMULATED — NO REAL MONEY"` banner before launching Razorpay test checkout or confirming simulated payment.

---

## 7. Accessibility & Mobile Layout Rules

1. **Touch Targets:** Minimum `44×44 dp` on all buttons, nav tabs, close icons, and list rows.
2. **Safe Areas & Keyboard:** Wrap screens with `SafeAreaView` (`react-native-safe-area-context`); use `KeyboardAvoidingView` on `Login`, `Register`, `Mitra AI`, and input sheets so Android soft keyboard never hides submit buttons.
3. **Font Scaling & Contrast:** Respect `allowFontScaling` with clean layout wrapping (`flex-wrap` / `numberOfLines` where appropriate); maintain high contrast on `lic-800/900` headers and `#ffffff`/`#f6f8fc` surfaces.
4. **Screen-Reader Labels:** Preserve `accessibilityLabel` on icon-only buttons (`Notifications`, `Close Sheet`, `Send`, `QR Code`).

---

## 8. Visual Elements Locked Against Unapproved Changes

1. Exact `lic-*` and `gold-*` colour palette and `#f6f8fc` canvas.
2. `Mukta` font family across Latin and Devanagari text.
3. Exact 5-tab bar order and labels: `Home`, `Plans`, `Mitra AI` (elevated center orb), `Policies`, `Profile`.
4. `Home` hero gradient with overlapping white Due Card and 4×3 `e-Services` grid.
5. `Plans` horizontal category chips + `openPlan` bottom sheet layout.
6. `Mitra AI` dark rounded header, suggestion chips above composer, and left/right bubble styling.

---

## 9. Known `DESIGN.html` Limitations to Fix During Implementation

| Prototype Limitation in `DESIGN.html` | Required Fix in React Native App |
|---|---|
| Hardcoded `"Premium due in 16 days"` | Compute dynamically from `next_due_date - today` (`FR-006`). |
| Hardcoded `"Arjun Sharma"`, `"₹75,00,000"`, `"3 active policies"` | Read signed-in user's `profiles` and sum active `policies` dynamically (`FR-005`). |
| Hardcoded `POLICIES` & `PLANS` arrays in JS | Fetch `plans` and RLS-protected `policies` from Supabase (`FR-009`, `FR-014`). |
| Keyword-matching `reply(q)` mock AI | Replace with server-side `mitra` Edge Function calling Gemini (`FR-018`). |
| `e-Services` & `Profile` rows mostly trigger `toast()` | Wire real navigation/CRUD (`Policies`, `Pay`, `Nominees`, `Language`) and clear demo info modals for out-of-scope services (`FR-007`, `FR-029`). |
| Profile footer prints `IRDAI Regn. No. 512` | Replace with clear non-affiliation academic disclaimer (`FR-030`). |
| Home/Profile badges show `KYC verified` / `Verified` | Replace with unmistakably synthetic **`Demo Profile`** label (`FR-005`, `FR-029`). |
| Static HTML status bar (`9:41`) | Omit fake HTML status bar; use native Android `StatusBar` (`light-content` on dark headers, `dark-content` on light headers). |
| Notification bell has no handler; Voice mic shows fake `"Listening…"` | Bell opens simple due-summary sheet; Mic button displays honest `"Voice input is not available in this prototype"` notice. |
