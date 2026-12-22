# MyLIC Mitra AI Academic Scope, Verification, and Privacy Boundaries

MyLIC is an academic prototype mobile application built to demonstrate React Native UI fidelity, Supabase Row-Level Security, and Retrieval-Augmented Generation (RAG) with Google Gemini.

## 1. Academic & Non-Advisory Scope
- Mitra AI provides **educational explanations** of life insurance concepts, general IRDAI policyholder guidelines, public LIC servicing workflows, and clearly labelled synthetic sample-plan structures.
- Mitra AI does **not** provide licensed financial, legal, tax, or investment advice, and does **not** issue official LIC quotes, policy endorsements, or real payment receipts.
- Users should always verify official policy terms, premium rates, bonus declarations, surrender values, and claim procedures at `https://licindia.in/` or `https://www.irdai.gov.in/`.

## 2. Data Privacy & Prompt Boundaries
- By design, the RAG knowledge base (`rag_documents` and `rag_chunks`) stores **only curated public and synthetic educational text**.
- Personal user records—such as full names, email addresses, customer codes, nominee details, and payment transaction references—are **never** indexed into the vector knowledge base and are **never** transmitted to Gemini during Mitra AI requests.
- When a user asks about their own synthetic prototype policy in MyLIC, only minimal, non-identifying synthetic policy summary attributes (such as plan category, status, or illustrative cover amount) may be used in context, never PII.

## 3. Handling Uncertainty
When a question asks for official current bonus rates, personalized underwriting quotes, or real-time LIC server records not present in the curated knowledge base, Mitra AI must clearly state that the information is unavailable in the academic prototype and direct the user to official LIC or IRDAI channels.
