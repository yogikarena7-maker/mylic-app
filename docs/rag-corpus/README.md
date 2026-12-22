# MyLIC RAG Curated Knowledge Corpus (Milestone 4.2)

This directory contains the curated, source-attributed knowledge corpus used by **Mitra AI** in the MyLIC academic prototype.

## 1. Corpus Design & Safety Rules

- **No Private Data:** No user profiles, names, emails, customer codes, nominee details, or payment references are ever included in this corpus.
- **Source Attribution:** Every document in [manifest.json](manifest.json) records `slug`, `title`, `category`, `language`, `source_url`, `retrieval_date`, `verification_status`, and `is_active`.
- **Academic Sample-Plan Labelling:** Documents in `plan_sample` are explicitly marked as synthetic academic illustrations and must never be presented as official LIC rates or binding policy terms.
- **Copyright Hygiene:** All corpus files are concise, original educational summaries derived from publicly available IRDAI/LIC guidance rather than wholesale copies of copyrighted documents.
- **Hindi Coverage Scope:** `lic-servicing-guide-hi` is an **abridged Hindi guide** covering essential online payment and servicing workflows rather than a complete word-for-word translation of `lic-public-servicing-overview-en`. Similarly, `beema-niyam-hindi-basics-hi` is a concise Hindi summary of core policyholder rules.

## 2. Document Inventory

| Slug | Category | Language | Source URL | Retrieval Date | Verification Status | Active |
|---|---|---|---|---|---|---|
| `term-vs-endowment-basics-en` | `insurance_concept` | `en` | `https://policyholder.gov.in/web/guest/life-insurance` | `2026-12-02` | Verified Public Concept (IRDAI Policyholder Education) | `true` |
| `grace-period-and-lapse-en` | `insurance_concept` | `en` | `https://policyholder.gov.in/web/guest/life-insurance` | `2026-12-02` | Verified Public Concept (IRDAI Policyholder Education) | `true` |
| `nomination-and-claims-en` | `insurance_concept` | `en` | `https://policyholder.gov.in/web/guest/life-insurance` | `2026-12-02` | Verified Public Concept (Insurance Act Sec. 39 / IRDAI) | `true` |
| `beema-niyam-hindi-basics-hi` | `insurance_concept` | `hi` | `https://policyholder.gov.in/web/guest/life-insurance` | `2026-12-02` | Verified Public Concept (IRDAI Policyholder Education - Hindi) | `true` |
| `irdai-free-look-and-grievance-en` | `servicing_guide` | `en` | `https://irdai.gov.in/protection-of-policyholders-interests` | `2026-12-02` | Verified Public Guidance (IRDAI Policyholder Protection / Bima Bharosa) | `true` |
| `lic-public-servicing-overview-en` | `servicing_guide` | `en` | `https://licindia.in/customer-services` | `2026-12-02` | Verified Public Overview (LIC India Customer Services) | `true` |
| `lic-servicing-guide-hi` | `servicing_guide` | `hi` | `https://licindia.in/pay-premium-online` | `2026-12-02` | Verified Public Overview (LIC India Pay Online - Abridged Hindi) | `true` |
| `sample-plan-jeevan-umang-academic-en` | `plan_sample` | `en` | `https://licindia.in/lic-s-jeevan-umang` | `2026-12-02` | Academic Prototype Sample — Not Official Policy Terms | `true` |
| `sample-plan-term-protection-academic-en` | `plan_sample` | `en` | `https://licindia.in/lic-s-new-tech-term` | `2026-12-02` | Academic Prototype Sample — Not Official Policy Terms | `true` |
| `mitra-academic-disclaimer-en` | `disclaimer` | `en` | `null` | `2026-12-02` | MyLIC Academic Prototype Governance Policy | `true` |

## 3. Chunking & Embedding Specification

- **Chunk Size:** ~1,200–1,600 characters per chunk (target 1,400 chars) with ~150 characters overlap.
- **Content Hashing:** SHA-256 hex digest (64 characters) over normalized document text for idempotent change detection.
- **Embedding Model:** `gemini-embedding-001`
- **Task Type:** `RETRIEVAL_DOCUMENT`
- **Output Dimensions:** `768` (L2-normalized to unit length before storage in `public.rag_chunks.embedding`).
