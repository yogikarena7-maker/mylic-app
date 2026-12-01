# MyLIC — Project Charter

## 1. Project Identification & Summary

| Field | Value |
|---|---|
| **Project Name** | MyLIC |
| **Project Type** | Academic Internship Project / Independent Student Prototype (BCA Semester 6) |
| **Domain** | Life Insurance Information & Customer Self-Service |
| **Target Platform** | Android Mobile Application (React Native + Expo, built via EAS Cloud Build) |
| **Duration & Effort** | 30 Calendar Days · ~3–4 focused hours/day (~90–120 total hours) |
| **Team Size** | 1 Student Developer (AI-assisted workflow) |
| **Primary Sources** | [DESIGN.html](../../DESIGN.html), [MyLIC_30_Day_Build_Plan (1).pdf](../../MyLIC_30_Day_Build_Plan%20(1).pdf) |

**Executive Summary:**  
MyLIC is an Android mobile application prototype designed for a single BCA Semester 6 student developer to build within a 30-day academic internship window. Preserving the visual identity and five-tab layout of the existing [DESIGN.html](../../DESIGN.html) prototype, MyLIC enables a demo policyholder to browse a catalogue of life insurance plans, inspect indicative plan summaries and an illustrative academic premium estimator, manage synthetic personal policy and nominee records backed by Supabase PostgreSQL with strict Row Level Security (RLS), experience a server-validated simulated premium payment demonstration (with optional Razorpay test mode only if time permits), and interact with **Mitra**, a server-side Gemini AI assistant that explains insurance concepts, compares available plans, and answers questions about the signed-in user's own demo policies.

---

## 2. Academic Context & Non-Affiliation Disclaimer

> [!IMPORTANT]
> **Independent Academic Prototype Disclaimer**  
> MyLIC is an independent student academic project created solely for a BCA Semester 6 internship demonstration. It is **not** an official application of the Life Insurance Corporation of India (LIC), is **not** affiliated with, sponsored by, or endorsed by LIC of India or IRDAI, and has **no** connection to LIC's internal systems or APIs.

The application and all accompanying documentation must uphold these factual boundaries:
1. **No Live Insurer Integration:** LIC of India does not provide a public policy-data API for this academic project. All customer profiles, policy numbers, due dates, payment histories, receipts, and nominee records are **synthetic demonstration data**.
2. **No Real Financial Transactions:** The app does not issue policies, verify real LIC policy status, settle real claims, or collect real money. Any payment flow is strictly a server-validated **simulated payment demonstration** first (and **Razorpay test mode** only if schedule time permits).
3. **Unverified Prototype Product Data:** The 8 plan entries in `DESIGN.html` are prototype sample records. Before any plan eligibility, bonus, or benefit text is presented as factual in the live app, it must be verified against current official public LIC product brochures and carry a source/verification date.
4. **No Real Personal Data:** No real policyholder names, Aadhaar/PAN numbers, real policy numbers, phone numbers, or financial credentials may be stored in seed data, screenshots, or documentation.

---

## 3. Problem Statement

Life insurance policyholders and prospective buyers often struggle to:
- Understand complex insurance terminology (e.g., sum assured, reversionary bonus, limited pay, deferment, ULIP vs. endowment vs. pure term cover).
- Compare plan categories side by side without wading through lengthy PDFs.
- Track multiple policy due dates, premium modes, and payment progress in one clear mobile interface.
- Receive quick, plain-language explanations tailored to their own policy parameters.

In an academic context, demonstrating how modern mobile UI, cloud authentication/database isolation, and server-side generative AI can solve these UX challenges requires a focused, secure, single-developer prototype—without pretending to integrate with proprietary insurer infrastructure.

---

## 4. Project Vision

Deliver a polished, responsive, security-conscious Android APK based faithfully on `DESIGN.html` that lets an academic evaluator or demo user log in, explore insurance plans, review isolated demo policies and nominees, run an illustrative premium calculation, complete a clearly marked demo/test premium payment, and ask Mitra AI grounded questions in plain language—all explainable line-by-line by the student developer during the final viva.

---

## 5. Target User / Persona

| Persona Attribute | Prototype Default (Synthetic Demo Persona) |
|---|---|
| **Name** | Arjun Sharma (synthetic demo customer; in live auth, any registered demo user) |
| **Role** | Retail life-insurance customer exploring self-service & new plans |
| **Context** | Uses an Android smartphone; wants quick due-date visibility, simple plan comparisons, and plain-English/Hindi explanations |
| **Technical Comfort** | Everyday mobile app user; expects familiar bottom-tab navigation, readable cards, and instant feedback |
| **Needs** | View active demo policies, understand coverage gaps, estimate indicative premiums, manage demo nominees, and chat with Mitra AI |

---

## 6. Primary Goals & Measurable Outcomes

| Goal ID | Goal | Measurable Outcome (by Day 30) |
|---|---|---|
| **G-1** | Preserve existing visual identity | All 5 tabs (`Home`, `Plans`, `Mitra AI`, `Policies`, `Profile`) match `DESIGN.html` palette (`#1b2150`–`#eff1fa`, `#eaa72c`), `Mukta` typography, and card hierarchy on Android. |
| **G-2** | Deliver secure user-isolated demo data | Email/password login & registration via Supabase Auth; PostgreSQL RLS verified so User A cannot read User B's demo policies or nominees. |
| **G-3** | Connect core screens to Supabase | `Plans` reads the 8 seeded plans with live search & category filter; `Policies` and `Profile` read/update the signed-in user's synthetic records. |
| **G-4** | Provide safe, server-side AI assistance | `Mitra AI` invokes the `mitra` Supabase Edge Function (Gemini API key server-side only) and answers using plan data + signed-in user's demo policies with safety guardrails. |
| **G-5** | Ship demonstrable Android APK | Standalone Android `.apk` built via Expo EAS on Day 28, installed on the developer's Android phone, and demonstrated offline-from-PC during the viva. |
| **G-6** | Maintain viva readiness & documentation | Developer can explain every screen, table, RLS policy, and Edge Function; academic report artifacts (SRS, ER, DFD, Use-Case diagrams, README) completed alongside features. |

---

## 7. Explicit Non-Goals (Out of Scope for 30-Day Window)

The following are **explicitly excluded** to protect the single-developer deadline:
- Live integration with LIC of India APIs, IRDAI systems, DigiLocker, or CKYC/e-KYC verification.
- Real-money payment processing, UPI mandate (NACH) registration, or live Razorpay production keys.
- Real policy underwriting, issuance, policy loan disbursement, or claim filing/settlement.
- Live SMS, WhatsApp, or email reminder gateways.
- Real branch/agent/doctor geolocation databases or 24×7 live human support/grievance ticketing.
- Separate web admin portal, agent portal, NestJS/FastAPI backend, Docker setup, or AI document OCR.
- Hardware biometric credential storage on server (device-level prompt is optional/excluded if unstable).

---

## 8. Single-Developer Constraint & Time Budget

- **Developer Count:** Strictly **1 developer** (BCA Semester 6 student). No multi-developer task splits.
- **Schedule:** 30 calendar days at ~3–4 hours/day, using AI-assisted IDE workflows (one screen/task at a time) plus manual review and on-device testing.
- **Hard Feature Freeze:** **Day 24**. Days 25–30 are reserved strictly for phone testing, bug fixes, splash/polish, EAS APK build, documentation, and viva rehearsal.
- **Protected Core (Never Cut):** Login/Auth, Plans Catalogue, Policies View, Mitra AI Chat, Simulated Payment Demo, installable Android APK, phone testing, and internship documentation.
- **Confirmed / Pre-Agreed Priority & Optional Features:**
  - `pgvector` semantic search is **deferred** (`mitra` reads the 8 plan rows directly from Postgres).
  - Simulated payment is built **first**; Razorpay test mode, due-date reminder notifications, and DB chat persistence remain **optional** and are dropped immediately if they threaten core stability, APK testing, or documentation.

---

## 9. Assumptions & Constraints

1. **Hardware Constraint:** Development runs on the student's home PC (not a Windows 7 lab PC, as modern Node/Expo CLI do not run reliably on Windows 7). Testing uses a physical Android phone with Expo Go, and final demo uses the installed EAS APK so the viva does not depend on lab PC tooling.
2. **Free-Tier Limits:** Relies on Supabase Free Tier, Gemini API Free/Starter quota, and Expo EAS Free cloud build queue—meaning build wait times and API rate limits must be budgeted in Week 3–4.
3. **Secrets Discipline:** No Supabase service-role key, Gemini API key, or Razorpay secret may ever appear in client JS/TS code or GitHub commits.
4. **Demo Labelling:** Every policy screen, estimator, and disclaimer must visibly state that the app is an academic prototype with synthetic demo data.

---

## 10. Stakeholders

| Stakeholder | Role & Interest |
|---|---|
| **Student Developer (Sole Builder)** | Designs, reviews AI-generated code, tests on Android, builds APK, writes report, and defends architecture in academic viva. |
| **Academic Evaluator / Internship Mentor** | Reviews requirements, UX fidelity, security hygiene (RLS & key isolation), working APK demo, and student's technical comprehension. |
| **Demo User (Role-played during presentation)** | Tests onboarding, plan exploration, policy tracking, nominee management, illustrative premium calculation, and Mitra AI Q&A. |

*(No external LIC sponsor exists or is implied.)*

---

## 11. Final 30-Day Demo Success Criteria

The project is successful if, on Day 30:
1. The EAS-built `.apk` launches cleanly on an Android phone without needing a laptop server.
2. A user can register/log in, browse and filter the 8 plans, open a plan sheet with an illustrative estimator, view their own synthetic policies, manage demo nominees, complete at least a simulated (or Razorpay test-mode) payment demo, and receive coherent, grounded answers from Mitra AI.
3. No secret keys exist in the client bundle or GitHub repo, and RLS prevents cross-user data access.
4. Every claim in the UI and documentation accurately reflects the prototype's synthetic/academic boundaries.
