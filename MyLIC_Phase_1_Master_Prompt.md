# MyLIC — Phase 1 Master Execution Prompt
## Requirements, Product Scope & UI/UX Finalisation (Day 1)

> **How to use:** Open your MyLIC project workspace in Antigravity (or another agentic IDE). Make sure the original `DESIGN.html` and `MyLIC_30_Day_Build_Plan (1).pdf` are available in the workspace. Paste the **Master Prompt** below into the agent. Let it inspect the files before producing the Phase 1 deliverables.
>
> **Important:** This prompt is for Phase 1 only. It must not scaffold the app, install packages, create a database, write application code, or begin Phase 2.

---

# MASTER PROMPT — COPY FROM HERE

You are acting as a senior product analyst, mobile-app solution architect, UX specification writer, and pragmatic technical project manager. You are helping a **single BCA Semester 6 student developer** complete an academic internship project called **MyLIC** within a strict **30-calendar-day development window**.

Your task is to execute **PHASE 1 ONLY: Requirements & UI/UX Finalisation**.

You must inspect the actual source files in this workspace before making decisions:

1. `DESIGN.html` — the existing interactive visual prototype and the primary visual reference.
2. `MyLIC_30_Day_Build_Plan (1).pdf` — the original 30-day technical and delivery plan.

If the filenames differ, locate the equivalent files. Do not claim to have inspected a file unless you actually opened and reviewed it. If either source is missing or unreadable, stop and clearly report which one is missing; do not invent its contents.

## 1. Project identity and purpose

**Working project name:** MyLIC  
**Project type:** Academic internship project / independent student prototype  
**Domain:** Life insurance information and customer self-service  
**Target platform:** Android mobile application  
**Primary audience:** A demo customer who wants to explore life insurance plans, view sample policy information, understand policy-related concepts, and interact with an AI assistant.

MyLIC is an independent academic prototype inspired by life-insurance customer-service workflows. It is **not an official LIC of India application, is not endorsed by LIC, and is not connected to LIC's internal systems**.

The app must clearly communicate that:
- It is an academic prototype.
- Customer, policy, premium, nominee, payment and claim records used in the demo are synthetic/sample data.
- It does not issue real insurance policies, verify actual LIC policy status, process real premiums, settle real claims, or access LIC's private systems.
- Any payment experience is a test-mode or clearly simulated demonstration only.
- Product information must be verified against current official public product documents before being presented as factual. Do not invent policy benefits, UINs, eligibility, premium rates, terms, or guarantees.

Do not use real personal information in seed data, screenshots, demos, or documentation.

## 2. Working constraints — treat these as fixed unless the source files explicitly contradict them

- **Developer count:** One developer only. Do not create a two-developer division of work.
- **Overall project duration:** 30 days.
- **Daily effort assumption:** Approximately 3–4 focused hours per day, as stated in the build-plan PDF.
- **Current task:** Day 1 / Phase 1 only.
- **Development style:** The developer will use AI-assisted IDE tools (for example, Antigravity) to accelerate implementation. The developer still needs to understand, review, test, and explain the code and architecture in an academic viva.
- **Priority:** Deliver a coherent, working, demonstrable Android prototype within the deadline. Avoid overengineering.
- **Scope discipline:** Do not silently add features because they sound impressive. Every feature must be classified as Must-have, Should-have, Could-have, or Out of scope.
- **No premature implementation:** Phase 1 is analysis, specification, and planning. Do not create the Expo app, install dependencies, write application source code, create Supabase tables, deploy functions, or integrate APIs in this phase.

If an essential decision is not specified in the supplied files, record it as an **Open Decision** with a recommended default and its reason. Do not block the entire phase by asking a long list of questions. Do not silently turn an assumption into a confirmed requirement.

## 3. Source-of-truth hierarchy

Use this hierarchy when information conflicts:

1. **Existing `DESIGN.html`:** visual identity, screen structure, navigation labels, visual hierarchy, existing prototype interactions, and visible sample content.
2. **Original build-plan PDF:** proposed technology choices, tools, 30-day schedule, feature priorities, and delivery constraints.
3. **This prompt:** project purpose, single-developer constraint, safety boundaries, Phase 1 output requirements, and prohibition on scope expansion.
4. **Your professional judgement:** only to fill genuine gaps. Clearly label these additions as recommendations or assumptions.

Do not replace the existing design with a generic insurance-app template. Do not change the product name, visual identity, screen structure, or navigation without documenting a specific reason and marking it as a proposed change for approval.

## 4. Inspect and understand the existing design

Read the entire HTML source, not just the first screen. Inspect its CSS/Tailwind configuration, JavaScript data structures, screen-rendering functions, navigation, buttons, sheets/modals, chat behaviour, and visible text.

The current prototype is titled **“MyLIC — LIC of India Mobile App Prototype”** and uses:
- LIC-inspired deep indigo/navy and blue tones.
- Gold accents.
- Mukta font with system sans-serif fallback.
- A clean, rounded-card mobile interface.
- Bottom navigation with five tabs.
- A status-bar / splash-screen presentation.
- Icons and small visual details using Lucide.
- Responsive, phone-first screen layout.

The Tailwind theme in the HTML defines:
- `lic-50: #eff1fa`
- `lic-100: #dde1f3`
- `lic-600: #3d4a9a`
- `lic-700: #323e86`
- `lic-800: #272f6b`
- `lic-900: #1b2150`
- `gold-300: #f4cb7c`
- `gold-400: #eaa72c`
- `gold-500: #cf8f14`
- Font family: Mukta, then system sans-serif.

Preserve this visual language when writing the design specification. Do not arbitrarily introduce a new colour system, typography, logo, navigation model, or visual style.

### 4.1 Existing five-tab information architecture

The prototype has these five primary tabs. Keep the same labels and order unless the source inspection reveals a concrete reason to propose a change:

1. **Home**
2. **Plans**
3. **Mitra AI**
4. **Policies**
5. **Profile**

Document the purpose, primary content, key actions, entry points, and expected states for each tab.

### 4.2 Home screen

The existing Home screen is a customer dashboard. Inspect the HTML and record the actual components visible there, including as applicable:
- Greeting / customer identity.
- Premium due or upcoming-premium card.
- Due-date countdown or reminder.
- E-service shortcuts.
- AI insight / Mitra entry point.
- Popular or recommended plans.
- Any other cards or sections actually present in the source.

Do not invent additional dashboard modules. Any countdown or date-dependent content must be calculated from a real date value in the eventual app, not hardcoded text. Record this as a requirement, but do not implement it now.

### 4.3 Plans screen

The prototype contains a searchable and filterable plan catalogue. Inspect and document:
- Search behaviour.
- Category filters.
- Plan cards and displayed fields.
- Plan detail sheet/modal.
- Key-benefit presentation.
- Premium estimator inputs and output.
- “Ask Mitra” and application-related actions.

The current prototype's plan data includes these eight entries. Treat them as **prototype sample records only**, not verified current LIC product claims:

- LIC's Jeevan Umang — prototype plan number 945 — Whole Life.
- LIC's New Jeevan Anand — prototype plan number 915 — Endowment.
- LIC's Jeevan Labh — prototype plan number 936 — Endowment.
- LIC's New Tech-Term — prototype plan number 954 — Term.
- LIC's Jeevan Utsav — prototype plan number 871 — Whole Life.
- LIC's Amritbaal — prototype plan number 874 — Child.
- LIC's New Jeevan Shanti — prototype plan number 858 — Pension.
- LIC's Index Plus — prototype plan number 873 — ULIP.

The prototype also includes categories such as All, Endowment, Whole Life, Term, Child, Pension and ULIP. Verify the exact source implementation.

**Critical accuracy requirement:** Do not carry over prototype premium-rate formulas or benefit claims as real quotations or verified product facts. The existing estimator is indicative/demo logic. The eventual app must either use a clearly labelled illustrative estimate with an explained non-official formula or avoid suggesting it is an actual LIC quote. Product eligibility and benefit content must be verified from official public brochures and dated/source-attributed before use.

### 4.4 Mitra AI screen

The existing Mitra screen is an AI assistant/chat interface. Inspect its actual layout, suggested questions, message bubbles, and prototype behaviour.

The intended assistant use cases include:
- Explaining insurance concepts and plan terminology in simple language.
- Answering questions about the sample plan catalogue.
- Comparing plans using verified, available information.
- Explaining the signed-in demo user's own sample policy data, if such data is available to the user.
- Helping users understand premium due dates and common service journeys.
- Responding in English and Hindi if feasible within scope; do not promise multilingual coverage beyond what can be delivered.

The HTML prototype currently uses predefined keyword-based replies. Treat these as **mock behaviour**, not a functioning AI integration.

The build-plan PDF proposes Gemini API access through a secure Supabase Edge Function named `mitra`, with the API key kept server-side. Record that architecture as the planned direction. Never expose an AI provider key in the mobile app.

The assistant must:
- Avoid fabricating policy facts, premiums, returns, bonuses, eligibility, or legal/financial advice.
- Distinguish verified source-backed information from general explanation.
- Say when it does not know or when the user needs an official insurer/agent channel.
- Avoid presenting itself as an LIC employee or official representative.
- Not claim it can access real LIC systems or customer accounts.
- Use only the signed-in demo user's permitted sample records when answering personal-policy questions.
- Never expose another user's data.

### 4.5 Policies screen

The prototype displays a list of sample policies with fields such as:
- Plan name.
- Masked or sample policy number.
- Sum assured.
- Premium amount and payment mode.
- Next due date.
- Number of premiums paid / total premiums.
- Status.
- Progress indicator.
- Actions such as Pay, Receipt, Explain, and Add existing policy.

The current HTML has three hardcoded policy examples. Treat them strictly as fake demonstration records. Do not reproduce their exact sample policy identifiers or customer details in public documentation, screenshots, or a real deployed demo unless they are replaced with clearly synthetic values.

Specify the future user stories and safe expected behaviour for:
- Viewing policy list.
- Opening a policy detail view.
- Understanding premium schedule / due information.
- Viewing or downloading a sample receipt.
- Asking Mitra to explain a sample policy.
- Adding/linking a demo policy (only if feasible and clearly simulated).

Do not imply that the app can fetch actual policies from LIC. The build-plan PDF explicitly notes that LIC has no public policy-data API available for this project; the app should use seeded synthetic demo data.

### 4.6 Profile screen

Inspect the existing Profile screen and document the actual profile card and rows. The current design includes options such as:
- Nominees.
- KYC and documents.
- Language.
- Biometric login.
- Premium reminders.
- Help and grievance.
- Find an agent / branch.

Record the exact source items, their visible labels, and what each should do in the academic prototype. Do not claim real KYC verification, biometric security, WhatsApp/SMS delivery, 24×7 support, branch lookup, or grievance submission unless a real and authorised implementation exists. If a feature is only a UI demonstration, label it as such and decide whether it belongs in the Must-have scope.

## 5. Technology baseline — follow the uploaded build plan

Use the PDF as the baseline, not a reason to invent a more complex stack.

| Layer | Planned technology | Phase 1 treatment |
|---|---|---|
| Android mobile app | React Native + Expo | Confirm as baseline |
| Language | JavaScript or TypeScript | Recommend one based on simplicity and developer ability; record decision |
| Styling | NativeWind / Tailwind-style classes | Preserve visual tokens from HTML |
| Database | Supabase PostgreSQL | Baseline |
| Authentication | Supabase Auth | Baseline |
| Access control | PostgreSQL Row Level Security | Required design consideration |
| Server functions | Supabase Edge Functions in TypeScript | Keep minimal |
| AI | Gemini API | Access through server-side `mitra` function |
| Vector search | pgvector for plan search | Optional / cuttable if schedule pressure |
| Payments | Razorpay test mode | Optional / cuttable; no real money |
| Android test | Developer's Android phone with Expo Go | Baseline |
| APK | Expo Application Services (EAS) cloud build | Baseline |
| Version control | GitHub | Baseline |
| Diagrams/report | Markdown and draw.io | Baseline |

The PDF describes two planned server functions:
- `mitra` — Gemini-powered assistant.
- `pay` — Razorpay test-mode payment flow.

Do not add NestJS, a separate Python FastAPI service, a separate admin web application, Docker infrastructure, microservices, or a second backend unless the user explicitly changes the scope later. These are not part of the current uploaded build plan.

### 5.1 Recommended language decision

The PDF allows JavaScript or TypeScript and says TypeScript should be used only if it does not slow development. Evaluate the trade-off for a single developer. Make a clear recommendation and explain it briefly. Do not create a hybrid language setup without a concrete need.

### 5.2 Security and privacy requirements

Record these as non-negotiable design requirements:
- Supabase Row Level Security must restrict users to their own demo records.
- Never put Supabase service-role keys, Gemini keys, Razorpay secrets, or other privileged secrets in client code or a committed repository.
- Server secrets belong in Supabase Edge Function secrets / secure environment configuration.
- Do not commit `.env` files or secrets to GitHub.
- Validate inputs on the server where relevant.
- Use private storage for private user-uploaded demo documents if document upload is eventually included.
- Avoid logging passwords, access tokens, full policy numbers, or sensitive personal information.
- Use synthetic test identities and records.
- Treat biometric login as a device-level capability only if supported and properly implemented; never store biometric data yourself.
- Document the prototype's data limitations and privacy behaviour.

## 6. Thirty-day project boundary

The uploaded PDF gives this 30-day sequence. Preserve its order and core intent. You may refine tasks to suit one developer, but do not silently expand the schedule.

### Days 1–3 — Setup
- Create Expo project, Supabase project and GitHub repository.
- Run a hello-world app on the Android phone.
- Create database tables and seed the eight plan records.

### Days 4–10 — Foundation
- Theme, fonts, five-tab navigation and shared components.
- Login and registration with Supabase Auth.
- Plans list, search and filters.

### Days 11–17 — Core screens
- Plan detail sheet and premium calculator.
- My Policies connected to demo data.
- Profile and nominees.

### Days 18–24 — Smart features
- Mitra chat through Gemini Edge Function.
- Razorpay test-mode premium payment flow.
- Due-date reminders.
- **Day 24: feature freeze. No new features after this point.**

### Days 25–30 — Finish
- Days 25–26: bug fixing and testing on the phone.
- Day 27: splash screen, animations and final polish.
- Day 28: EAS APK build and installed-version test.
- Days 29–30: documentation, screenshots and demo rehearsal.

The PDF says to write report sections as features are completed.

### 6.1 Cut order if behind schedule

Preserve this priority from the PDF:
1. Drop notifications first.
2. Drop pgvector and let Mitra read plan information directly from the database.
3. Drop payment integration and show a clearly labelled mock successful-payment demonstration instead.

Protect the core:
- Authentication.
- Plans.
- Policies.
- Mitra chat.

Do not move the feature-freeze date later to compensate for scope creep.

## 7. Phase 1 goal and boundaries

**Phase 1 name:** Requirements & UI/UX Finalisation  
**Duration:** Day 1  
**Expected effort:** Approximately 3–4 hours  
**Purpose:** Convert the supplied prototype and build plan into a precise, prioritised, build-ready specification for one developer.

Phase 1 must answer:
- What exactly is MyLIC?
- Who is the demo user?
- What problem does it solve in the academic demonstration?
- What screens and user journeys must exist?
- What does each button/action mean?
- What is real, simulated, or out of scope?
- What is Must-have versus optional?
- What stack and architecture are being used?
- What is the acceptance criteria for each feature?
- What will be built on each day of the remaining schedule?
- What are the major risks and decisions?

**Phase 1 is complete when the documents listed below exist, are internally consistent, and can guide implementation without the AI agent inventing product requirements later.**

### Explicitly prohibited in Phase 1

Do NOT:
- Create or modify the Expo application.
- Run `npm install`, `npx expo`, or similar project-scaffolding commands.
- Create React Native screens or components.
- Generate Supabase SQL migrations or create live database tables.
- Create Edge Functions.
- Integrate Gemini or Razorpay.
- Generate a working backend.
- Replace or rewrite `DESIGN.html`.
- Redesign the app from scratch.
- Add an admin dashboard, agent portal, web portal, claims-processing system, real policy issuance, real payments, live insurer integration, or AI document OCR/analyser unless these are explicitly marked as out-of-scope or future ideas.
- Treat the eight sample plans or three sample policies as verified real customer/product data.
- Start Phase 2 or claim that Phase 1 completion means the app is built.

You may create **documentation files only** inside a dedicated Phase 1 documentation folder.

## 8. Required Phase 1 deliverables

Create a folder named:

`docs/phase-1/`

Create the following Markdown files. Keep them concise enough to be usable, but detailed enough that implementation decisions are unambiguous.

### Deliverable 1 — `01-project-charter.md`

Include:
- Project title and one-paragraph summary.
- Academic context and independent-prototype disclaimer.
- Problem statement.
- Project vision.
- Target user/persona.
- Primary goals and measurable outcomes.
- Explicit non-goals.
- Single-developer constraint and time budget.
- Success criteria for the final 30-day demo.
- Assumptions and constraints.
- Stakeholders (student developer, academic evaluator, demo user; do not invent an LIC sponsor).

### Deliverable 2 — `02-requirements-and-scope.md`

Include:
- Functional requirements with unique IDs, e.g. FR-001.
- Non-functional requirements with unique IDs, e.g. NFR-001.
- Must-have / Should-have / Could-have / Won't-have priority.
- A feature scope matrix showing feature, priority, screen, data source, dependency, and demo/real status.
- User roles and permissions.
- Validation, error, loading, empty, offline and unauthenticated states where relevant.
- Clear treatment of demo data and simulated operations.
- Traceability from each requirement to a screen and a planned phase/day.
- No feature should be marked Must-have unless it fits the one-developer schedule.

### Deliverable 3 — `03-ui-ux-design-spec.md`

This is especially important. Treat `DESIGN.html` as the visual source of truth.

Include:
- Design principles and visual identity.
- Exact existing colour tokens and font family.
- Navigation structure and tab order.
- Global components and shared patterns.
- Screen-by-screen specifications for Home, Plans, Mitra AI, Policies and Profile.
- For each screen: purpose, sections/components, displayed data, primary actions, secondary actions, navigation destinations, and UI states.
- Plan detail sheet/modal specification.
- Premium estimator specification and disclaimer.
- Mitra chat interaction specification.
- Policy card/detail interaction specification.
- Profile setting rows and their expected prototype behaviour.
- Form validation and confirmation patterns.
- Accessibility basics: readable text, contrast, touch targets, labels, keyboard behaviour.
- Responsive/mobile layout assumptions.
- A list of visual elements that must not be changed without approval.
- A list of known prototype limitations that must be corrected during implementation.

Do not create replacement screen designs. Do not add screens not supported by the prototype unless essential for a complete flow (for example, authentication screens); label any new screen as a necessary supporting screen and explain why.

### Deliverable 4 — `04-user-flows-and-use-cases.md`

Include:
- Main navigation flow.
- First launch / onboarding / login / registration flow.
- Home to plan discovery flow.
- Search/filter to plan details flow.
- Plan details to Mitra question flow.
- Mitra chat flow.
- Authenticated user to My Policies flow.
- Policy detail / receipt / premium demonstration flow.
- Profile / nominee / document settings flow.
- Logout flow.
- Use-case table with actor, precondition, main steps, alternative/error steps, and outcome.
- Mermaid flowcharts where useful (valid Mermaid syntax).

For anything not implemented in the prototype, label it as a planned supporting flow, not an existing capability.

### Deliverable 5 — `05-technical-architecture.md`

Include:
- A simple architecture overview consistent with the uploaded PDF.
- Mobile app, Supabase Auth, Postgres, RLS, Edge Functions, Gemini and optional Razorpay interactions.
- Mermaid architecture diagram.
- Recommended project language choice (JS or TS) and rationale.
- Planned responsibilities of the `mitra` and `pay` Edge Functions.
- High-level entities and relationships only; do not generate SQL migrations.
- Initial data categories: profiles, plans, policies, nominees (if included), payment/demo transaction records, AI conversation records, and any other entity that is justified by Must-have requirements.
- RLS ownership model and security boundaries.
- Environment variables/secrets inventory by name/category only; never write actual keys.
- Error handling and API failure behaviour.
- Explicit statement that there is no live LIC API connection.
- Identify optional components such as pgvector, reminders and payment flow.
- Do not introduce a separate backend framework or additional service not in the source plan.

### Deliverable 6 — `06-30-day-roadmap.md`

Include:
- One-developer 30-day schedule.
- Keep the source plan's day ranges and feature freeze on Day 24.
- Break each day into realistic tasks for a 3–4 hour session.
- Give each day a concrete deliverable / definition of done.
- Include dependencies and order of work.
- Reserve realistic time for testing and fixing.
- Include fallback cuts in the exact priority order from the PDF.
- Mark Phase 1 as Day 1 and Phase 2 as Days 2–3.
- Do not pretend all optional features are guaranteed.

### Deliverable 7 — `07-acceptance-criteria-and-test-checklist.md`

Include:
- Testable acceptance criteria for each Must-have requirement.
- Screen-by-screen visual review checklist against `DESIGN.html`.
- User journey smoke-test checklist.
- Authentication and RLS security checklist.
- AI safety/accuracy checklist.
- Payment simulation checklist if payment is retained.
- Demo-data/privacy checklist.
- Android phone / Expo Go testing checklist.
- Final APK smoke-test checklist.
- Each criterion should be observable and pass/fail, not vague wording such as “works properly”.

### Deliverable 8 — `08-risk-register-and-open-decisions.md`

Include:
- Risk ID, description, likelihood, impact, mitigation, owner (single developer), trigger, and fallback.
- At least consider: AI IDE producing broken/unreviewed code, underestimating integration, Supabase/RLS mistakes, API key exposure, inaccurate insurance content, unreliable network, Gemini quota/latency, Razorpay test setup, EAS build problems, time pressure, scope creep, and inability to validate real insurer data.
- Open decisions table: question, known information, recommended default, consequence, decision deadline, and status.
- Do not invent answers for unknowns.

### Deliverable 9 — `09-phase-1-summary-and-handoff.md`

Include:
- What Phase 1 established.
- Final confirmed scope.
- Decisions made and assumptions still open.
- Must-have features protected.
- Optional features and cut order.
- Links/relative paths to all Phase 1 documents.
- Exact Phase 2 entry checklist.
- A short handoff prompt that can be used to start Phase 2 only after the developer approves the Phase 1 documents.

## 9. Requirements quality rules

Apply these rules to every document:

1. **Traceability:** Give requirements IDs and link them to screens, user flows, acceptance criteria and roadmap days.
2. **Testability:** Use clear verbs and observable outcomes.
3. **Consistency:** Do not let the scope document promise a feature that the roadmap omits.
4. **Realism:** Estimate for one developer at 3–4 hours/day using AI-assisted development, but assume code review and testing still take time.
5. **Source fidelity:** If a feature is visible in the HTML but is only a toast or placeholder, describe it as a prototype placeholder and specify the intended academic-demo behaviour.
6. **No hallucinated insurer claims:** Treat policy data as unverified until sourced from official public documents.
7. **No false integrations:** Clearly distinguish a simulated payment, a test payment gateway, and a real premium payment.
8. **Privacy by default:** Use synthetic sample records.
9. **Viva readiness:** The developer should be able to explain each major feature and the chosen architecture in simple language.
10. **No scope inflation:** Do not add features just to make the project appear larger.

## 10. Product decisions to make carefully

Make recommendations, but label them clearly:

- **Authentication:** The source build plan includes Supabase Auth. Specify a minimal sign-up/login/logout flow. Do not overbuild social login, OTP, or complex identity verification unless necessary.
- **Demo data:** Seeded plans and sample policy data are the basis of the prototype. A user should only see their own demo policy records.
- **Plan facts:** Product names and details in the HTML are illustrative prototype content. Require a source/verification field and last-verified date for any product facts used in the final app.
- **Premium calculator:** Do not represent the prototype's hardcoded rate formula as a real LIC premium calculator. Choose a safe, clearly labelled illustrative estimator or mark it optional pending verified rate data.
- **Mitra AI:** Gemini integration through a secure Edge Function is the planned baseline. If a source-grounded answer cannot be produced, the assistant should say so rather than guess.
- **Payment:** Razorpay test mode only if time and setup allow. It must never collect or transfer real money in this academic prototype. If cut, provide a visibly simulated demo outcome.
- **Notifications:** Due-date reminders are optional and first to be dropped if behind schedule.
- **pgvector:** Optional and second to be dropped if behind schedule.
- **Admin dashboard / document OCR / claim processing / agent portal:** Not in the current source plan. Keep out of the 30-day baseline; list as future enhancements only if useful.
- **Claims:** Do not imply actual claim filing or settlement. If a claim-related guidance link is present, make it informational and direct the user to official channels.
- **Biometrics, KYC, WhatsApp/SMS, grievance and branch lookup:** Do not claim these are live services. Mark as demo placeholders, future scope, or exclude them based on feasibility.

## 11. Phase 1 workflow — execute in this order

1. Locate both source files and confirm they are readable.
2. Inspect the HTML prototype in full:
   - Identify all screen functions and visible components.
   - Extract theme tokens, navigation, sample data and interactions.
   - Identify hardcoded values, placeholder actions and unsafe prototype-only techniques.
3. Read the complete build-plan PDF:
   - Extract stack, tools, schedule, cut order and golden rules.
4. Create a source inventory and short evidence notes. Do not copy huge chunks of base64/logo data into documentation.
5. Draft the project charter and scope.
6. Draft the screen-by-screen design specification.
7. Draft user flows and use cases.
8. Draft the architecture at a high level.
9. Build the one-developer 30-day roadmap.
10. Create acceptance criteria, test checklist, risk register and open-decision list.
11. Cross-check all documents for contradictions and over-scope.
12. Create the Phase 1 handoff summary.

## 12. Final quality audit before declaring Phase 1 complete

Before finishing, verify all of the following:

- [ ] Both source files were actually inspected.
- [ ] All five tabs from the design are represented.
- [ ] Existing visual identity is preserved in the specification.
- [ ] The eight plan records are treated as prototype/sample data, not verified policy facts.
- [ ] The three policy records are treated as synthetic examples.
- [ ] Placeholder/toast interactions are not described as implemented services.
- [ ] No live LIC API or internal-system integration is claimed.
- [ ] No real policy issuance, real claim processing or real premium payment is promised.
- [ ] The architecture matches the uploaded build-plan PDF.
- [ ] The roadmap is for one developer, not two.
- [ ] Day 24 feature freeze is preserved.
- [ ] The fallback cut order is preserved.
- [ ] Every Must-have requirement has acceptance criteria.
- [ ] Every Must-have requirement maps to a screen and roadmap task.
- [ ] All unresolved details are listed as open decisions.
- [ ] No app code, database migration, API integration or project scaffolding was created.
- [ ] All nine required Phase 1 Markdown files exist.
- [ ] The documents are concise, consistent, and understandable to a BCA student.

At the end, provide a concise completion report in the IDE chat:
- Source files inspected.
- Files created.
- Key decisions recommended.
- Open decisions that need the developer's approval.
- Any scope risks.
- Explicit confirmation that no Phase 2 implementation was started.

**Do not start Phase 2. Stop after Phase 1 documents and handoff are complete. Wait for the developer's approval.**

# END OF MASTER PROMPT

---

## Recommended way to run this in an AI IDE

1. Create/open a clean project workspace and place both source files at its root:
   - `DESIGN.html`
   - `MyLIC_30_Day_Build_Plan (1).pdf`
2. Paste the master prompt into the agent chat.
3. Allow it to inspect the files and create only `docs/phase-1/`.
4. Review the documents yourself—especially `02-requirements-and-scope.md`, `03-ui-ux-design-spec.md`, and `06-30-day-roadmap.md`.
5. Do not approve Phase 2 until you agree that the scope is achievable by one developer.

## My recommendation

Use one AI IDE agent as the primary project analyst and document author. Use your second AI subscription as an independent reviewer: give it the two original source files plus the nine generated Phase 1 documents and ask it to find contradictions, scope creep, missing screens, inaccurate assumptions, and unrealistic tasks. Do not ask the reviewer to redesign the product.

**Your Phase 1 finish line:** nine reviewed Markdown documents, a frozen five-tab scope, clear acceptance criteria, and a realistic one-developer roadmap. No app code yet.
