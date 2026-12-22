#!/usr/bin/env node
/**
 * MyLIC Milestone 4.2 — Curated RAG Knowledge Base Ingestion Script
 *
 * - Reads GEMINI_API_KEY, SUPABASE_URL (or EXPO_PUBLIC_SUPABASE_URL), and
 *   SUPABASE_SERVICE_ROLE_KEY strictly from process.env (never from source files).
 * - Never prints or logs secret values.
 * - Supports `--dry-run` to validate corpus, hashing, and chunking locally without
 *   calling Gemini or mutating Supabase.
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { createClient } from "@supabase/supabase-js";

export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_TASK_TYPE = "RETRIEVAL_DOCUMENT";
export const EMBEDDING_DIMENSIONS = 768;

export const ALLOWED_CATEGORIES = new Set([
  "plan_sample",
  "insurance_concept",
  "servicing_guide",
  "disclaimer",
]);

export const ALLOWED_LANGUAGES = new Set(["en", "hi", "bilingual"]);

const PRIVATE_DATA_PATTERNS = [
  /\bcustomer_code\b/i,
  /\brazorpay_(?:payment|order|signature)\b/i,
  /\b(?:user_id|profile_id|policy_number|nominee_name)\b/i,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b[A-Z]{5}[0-9]{4}[A-Z]\b/,
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\beyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}\./,
  /\bsb_secret_[0-9A-Za-z_-]{10,}\b/,
  /\bBearer\s+[0-9A-Za-z._-]{16,}\b/i,
];

export function redactSecrets(message, extraSecrets = []) {
  let out = String(message ?? "");
  for (const secret of extraSecrets) {
    if (typeof secret === "string" && secret.trim().length >= 6) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out
    .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "[REDACTED_GEMINI_KEY]")
    .replace(/\bsb_secret_[0-9A-Za-z_-]{10,}\b/g, "[REDACTED_SUPABASE_KEY]")
    .replace(/\beyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{6,}\b/g, "[REDACTED_JWT]")
    .replace(/(Bearer\s+)[0-9A-Za-z._-]{10,}/gi, "$1[REDACTED]");
  return out;
}

export function normalizeText(rawText) {
  return String(rawText ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export function computeContentHash(text) {
  const normalized = normalizeText(text);
  return crypto.createHash("sha256").update(normalized, "utf8").digest("hex");
}

export function assertNoPrivateData(text, label = "document") {
  for (const pattern of PRIVATE_DATA_PATTERNS) {
    if (pattern.test(text)) {
      throw new Error(`Private/secret-like pattern detected in ${label}; aborting ingestion.`);
    }
  }
}

export function validateDocumentMetadata(doc) {
  if (!doc || typeof doc !== "object") {
    throw new Error("Document metadata entry must be an object.");
  }
  const slug = String(doc.slug ?? "").trim();
  if (slug.length < 2 || slug.length > 120 || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error(`Invalid slug "${slug}": must be 2-120 lowercase alphanumeric/hyphen chars.`);
  }

  const title = String(doc.title ?? "").trim();
  if (title.length < 2 || title.length > 200) {
    throw new Error(`Invalid title length for "${slug}": must be 2-200 chars.`);
  }

  if (!ALLOWED_CATEGORIES.has(doc.category)) {
    throw new Error(`Invalid category "${doc.category}" for "${slug}".`);
  }

  if (!ALLOWED_LANGUAGES.has(doc.language)) {
    throw new Error(`Invalid language "${doc.language}" for "${slug}".`);
  }

  const verificationStatus = String(doc.verification_status ?? "").trim();
  if (verificationStatus.length < 3) {
    throw new Error(`Invalid verification_status for "${slug}".`);
  }

  if (doc.source_url !== null && doc.source_url !== undefined) {
    let parsed;
    try {
      parsed = new URL(String(doc.source_url));
    } catch {
      throw new Error(`Invalid source_url for "${slug}".`);
    }
    if (parsed.protocol !== "https:") {
      throw new Error(`source_url for "${slug}" must use https://.`);
    }
  }

  const retrievalDate = String(doc.retrieval_date ?? "").trim();
  const dateMatch = retrievalDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) {
    throw new Error(`Invalid retrieval_date "${retrievalDate}" for "${slug}" (expected YYYY-MM-DD).`);
  }
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() + 1 !== month ||
    parsedDate.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar retrieval_date "${retrievalDate}" for "${slug}".`);
  }

  if (typeof doc.is_active !== "boolean") {
    throw new Error(`is_active must be boolean for "${slug}".`);
  }

  assertNoPrivateData(`${title}\n${verificationStatus}`, `metadata:${slug}`);
}

export function chunkText(rawText, options = {}) {
  const minChars = options.minChars ?? 1200;
  const targetChars = options.targetChars ?? 1400;
  const maxChars = options.maxChars ?? 1600;
  const overlapChars = options.overlapChars ?? 150;

  if (minChars <= 0 || targetChars < minChars || maxChars < targetChars) {
    throw new Error("Invalid chunk size bounds.");
  }
  if (overlapChars < 0 || overlapChars >= minChars) {
    throw new Error("Invalid overlapChars: must be >= 0 and < minChars.");
  }

  const text = normalizeText(rawText);
  if (text.length < 10) {
    throw new Error("Document content must be at least 10 non-whitespace characters.");
  }

  if (text.length <= maxChars) {
    return [text];
  }

  const chunks = [];
  let start = 0;

  while (start < text.length) {
    const remaining = text.length - start;
    if (remaining <= maxChars) {
      const tail = text.slice(start).trim();
      if (tail.length >= 10) {
        chunks.push(tail);
      } else if (chunks.length > 0 && tail.length > 0) {
        chunks[chunks.length - 1] = `${chunks[chunks.length - 1]}\n${tail}`;
      }
      break;
    }

    const windowMin = start + minChars;
    const windowMax = Math.min(text.length, start + maxChars);
    const preferredEnd = Math.min(text.length, start + targetChars);

    let splitAt = -1;
    const candidateDelimiters = ["\n\n", "\n", "। ", ". ", " "];
    for (const delim of candidateDelimiters) {
      const delimAdvance = delim === ". " || delim === "। " ? 1 : 0;
      const backIdx = text.lastIndexOf(delim, preferredEnd);
      if (backIdx >= windowMin) {
        splitAt = backIdx + delimAdvance;
        break;
      }
      const fwdIdx = text.indexOf(delim, preferredEnd);
      if (fwdIdx !== -1 && fwdIdx <= windowMax) {
        splitAt = fwdIdx + delimAdvance;
        break;
      }
    }

    if (splitAt === -1 || splitAt <= start) {
      splitAt = preferredEnd;
    }

    const piece = text.slice(start, splitAt).trim();
    if (piece.length >= 10) {
      chunks.push(piece);
    }

    if (splitAt >= text.length) {
      break;
    }

    let nextStart = Math.max(start + 1, splitAt - overlapChars);
    // Align overlap start cleanly to whitespace if nearby so we don't split mid-word unnecessarily
    if (nextStart > start + 1 && nextStart < splitAt) {
      const spaceIdx = text.indexOf(" ", nextStart);
      if (spaceIdx !== -1 && spaceIdx < splitAt && splitAt - spaceIdx >= Math.floor(overlapChars * 0.6)) {
        nextStart = spaceIdx + 1;
      }
    }
    start = nextStart;
  }

  return chunks;
}

export function normalizeL2(values) {
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dimensional embedding, got ${Array.isArray(values) ? values.length : typeof values}.`
    );
  }

  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      throw new Error(`Embedding contains non-finite value at index ${i}.`);
    }
    sumSq += v * v;
  }

  const norm = Math.sqrt(sumSq);
  if (!Number.isFinite(norm) || norm === 0) {
    throw new Error("Embedding vector has zero or non-finite L2 norm.");
  }

  return values.map((v) => v / norm);
}

export function formatPgVector(values) {
  return `[${values.join(",")}]`;
}

export function loadCorpus(corpusDir) {
  const resolvedDir = path.resolve(corpusDir);
  const manifestPath = path.join(resolvedDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Corpus manifest not found at ${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (!Array.isArray(manifest.documents) || manifest.documents.length === 0) {
    throw new Error("Corpus manifest must contain a non-empty documents array.");
  }

  const seenSlugs = new Set();
  return manifest.documents.map((doc) => {
    validateDocumentMetadata(doc);
    if (seenSlugs.has(doc.slug)) {
      throw new Error(`Duplicate slug "${doc.slug}" in corpus manifest.`);
    }
    seenSlugs.add(doc.slug);

    const filePath = path.resolve(resolvedDir, String(doc.file ?? ""));
    if (!filePath.startsWith(resolvedDir + path.sep)) {
      throw new Error(`Invalid file path outside corpus directory for "${doc.slug}".`);
    }
    if (!fs.existsSync(filePath)) {
      throw new Error(`Corpus source file missing for "${doc.slug}": ${doc.file}`);
    }

    const rawContent = fs.readFileSync(filePath, "utf8");
    const content = normalizeText(rawContent);
    assertNoPrivateData(content, `content:${doc.slug}`);

    const contentHash = computeContentHash(content);
    const chunks = chunkText(content);

    return {
      ...doc,
      source_url: doc.source_url ?? null,
      content,
      content_hash: contentHash,
      chunks,
    };
  });
}

export async function generateGeminiEmbedding({ apiKey, text, title, fetchImpl = fetch }) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required for live embedding generation.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent`;
  const response = await fetchImpl(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      model: `models/${EMBEDDING_MODEL}`,
      content: { parts: [{ text }] },
      taskType: EMBEDDING_TASK_TYPE,
      title,
      outputDimensionality: EMBEDDING_DIMENSIONS,
    }),
  });

  if (!response.ok) {
    const errText = redactSecrets(await response.text(), [apiKey]);
    throw new Error(`Gemini embedding request failed (${response.status}): ${errText.slice(0, 240)}`);
  }

  const payload = await response.json();
  const rawValues = payload?.embedding?.values;
  return normalizeL2(rawValues);
}

export async function ingestCorpus({
  corpusDir = path.resolve(process.cwd(), "docs/rag-corpus"),
  dryRun = false,
  supabase = null,
  embedder = null,
}) {
  const docs = loadCorpus(corpusDir);
  const summary = {
    dryRun,
    documentsTotal: docs.length,
    documentsSkipped: 0,
    documentsUpserted: 0,
    chunksGenerated: 0,
    chunksUpserted: 0,
    obsoleteChunksDeleted: 0,
    errors: [],
  };

  for (const doc of docs) {
    summary.chunksGenerated += doc.chunks.length;

    if (dryRun) {
      continue;
    }

    if (!supabase || !embedder) {
      throw new Error("Live ingestion requires both supabase client and embedder.");
    }

    try {
      const { data: existingDoc, error: fetchDocErr } = await supabase
        .from("rag_documents")
        .select("id, slug, title, category, language, verification_status, source_url, content_hash, is_active")
        .eq("slug", doc.slug)
        .maybeSingle();

      if (fetchDocErr) {
        throw new Error(`Failed reading existing document "${doc.slug}": ${fetchDocErr.message}`);
      }

      if (existingDoc) {
        const { data: existingChunks, error: chunksErr } = await supabase
          .from("rag_chunks")
          .select("chunk_index")
          .eq("document_id", existingDoc.id);

        if (chunksErr) {
          throw new Error(`Failed inspecting chunks for "${doc.slug}": ${chunksErr.message}`);
        }

        const existingIndices = new Set((existingChunks ?? []).map((r) => r.chunk_index));
        const chunksComplete =
          existingIndices.size === doc.chunks.length &&
          doc.chunks.every((_, idx) => existingIndices.has(idx));

        const metadataUnchanged =
          existingDoc.title === doc.title &&
          existingDoc.category === doc.category &&
          existingDoc.language === doc.language &&
          existingDoc.verification_status === doc.verification_status &&
          (existingDoc.source_url ?? null) === (doc.source_url ?? null) &&
          existingDoc.is_active === doc.is_active;

        if (existingDoc.content_hash === doc.content_hash && chunksComplete) {
          if (metadataUnchanged) {
            summary.documentsSkipped += 1;
            continue;
          }

          // Metadata-only update: chunks and content_hash are already valid, no re-embedding needed.
          const { error: metaErr } = await supabase
            .from("rag_documents")
            .update({
              title: doc.title,
              category: doc.category,
              language: doc.language,
              verification_status: doc.verification_status,
              source_url: doc.source_url,
              is_active: doc.is_active,
            })
            .eq("id", existingDoc.id);

          if (metaErr) {
            throw new Error(`Failed updating metadata for "${doc.slug}": ${metaErr.message}`);
          }

          summary.documentsUpserted += 1;
          continue;
        }
      }

      // Generate and validate all embeddings BEFORE mutating Supabase so partial
      // embedding failures leave existing DB records completely untouched.
      const embeddedChunks = [];
      for (let i = 0; i < doc.chunks.length; i++) {
        const vector = await embedder({
          text: doc.chunks[i],
          title: doc.title,
          slug: doc.slug,
          chunkIndex: i,
        });
        const normalizedVector = normalizeL2(vector);
        embeddedChunks.push({
          chunk_index: i,
          content: doc.chunks[i],
          metadata: {
            retrieval_date: doc.retrieval_date,
            source_url: doc.source_url,
            verification_status: doc.verification_status,
            content_hash: doc.content_hash,
            chunk_char_length: doc.chunks[i].length,
          },
          embedding: formatPgVector(normalizedVector),
        });
      }

      let documentId = existingDoc?.id ?? null;
      let insertedNewDoc = false;

      if (!documentId) {
        // Insert new document initially inactive with a pending sentinel hash until all chunks succeed.
        const { data: insertedDoc, error: insertDocErr } = await supabase
          .from("rag_documents")
          .upsert(
            {
              slug: doc.slug,
              title: doc.title,
              category: doc.category,
              language: doc.language,
              verification_status: doc.verification_status,
              source_url: doc.source_url,
              content_hash: "0".repeat(64),
              is_active: false,
            },
            { onConflict: "slug" }
          )
          .select("id")
          .single();

        if (insertDocErr || !insertedDoc?.id) {
          throw new Error(`Failed inserting rag_documents "${doc.slug}": ${insertDocErr?.message ?? "no id"}`);
        }
        documentId = insertedDoc.id;
        insertedNewDoc = true;
      } else if (existingDoc.is_active) {
        // Temporarily deactivate an existing active document before replacing its chunks so
        // partial-write failures never leave a stale/mismatched chunk set active.
        const { error: deactivateErr } = await supabase
          .from("rag_documents")
          .update({ is_active: false })
          .eq("id", documentId);

        if (deactivateErr) {
          throw new Error(`Failed deactivating rag_documents "${doc.slug}": ${deactivateErr.message}`);
        }
      }

      try {
        const chunkRows = embeddedChunks.map((row) => ({
          ...row,
          document_id: documentId,
        }));

        const { error: upsertChunksErr } = await supabase
          .from("rag_chunks")
          .upsert(chunkRows, { onConflict: "document_id,chunk_index" });

        if (upsertChunksErr) {
          throw new Error(`Failed upserting rag_chunks for "${doc.slug}": ${upsertChunksErr.message}`);
        }

        const { data: deletedRows, error: deleteObsErr } = await supabase
          .from("rag_chunks")
          .delete()
          .eq("document_id", documentId)
          .gte("chunk_index", doc.chunks.length)
          .select("id");

        if (deleteObsErr) {
          throw new Error(`Failed cleaning obsolete chunks for "${doc.slug}": ${deleteObsErr.message}`);
        }

        // Step A: Update metadata & content_hash ONLY after chunk operations succeed (still inactive).
        const { error: finalizeErr } = await supabase
          .from("rag_documents")
          .update({
            title: doc.title,
            category: doc.category,
            language: doc.language,
            verification_status: doc.verification_status,
            source_url: doc.source_url,
            content_hash: doc.content_hash,
          })
          .eq("id", documentId);

        if (finalizeErr) {
          throw new Error(`Failed finalizing rag_documents "${doc.slug}": ${finalizeErr.message}`);
        }

        // Step B: Reactivate document per manifest is_active ONLY after finalization succeeds.
        if (doc.is_active) {
          const { error: reactivateErr } = await supabase
            .from("rag_documents")
            .update({ is_active: true })
            .eq("id", documentId);

          if (reactivateErr) {
            throw new Error(`Failed reactivating rag_documents "${doc.slug}": ${reactivateErr.message}`);
          }
        }

        summary.documentsUpserted += 1;
        summary.chunksUpserted += chunkRows.length;
        summary.obsoleteChunksDeleted += Array.isArray(deletedRows) ? deletedRows.length : 0;
      } catch (writeErr) {
        if (insertedNewDoc && documentId) {
          // Compensating cleanup for brand-new documents (ON DELETE CASCADE removes partial chunks).
          await supabase.from("rag_documents").delete().eq("id", documentId);
        }
        throw writeErr;
      }
    } catch (err) {
      summary.errors.push({
        slug: doc.slug,
        message: redactSecrets(err?.message ?? String(err), [
          process.env.GEMINI_API_KEY,
          process.env.SUPABASE_SERVICE_ROLE_KEY,
        ]),
      });
    }
  }

  return summary;
}

function parseCliArgs(argv) {
  const args = { dryRun: false, corpusDir: path.resolve(process.cwd(), "docs/rag-corpus") };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--dry-run") {
      args.dryRun = true;
    } else if (token === "--corpus-dir" && argv[i + 1]) {
      args.corpusDir = path.resolve(argv[++i]);
    } else {
      throw new Error(`Unknown or incomplete CLI argument: ${token}`);
    }
  }
  return args;
}

async function main() {
  const { dryRun, corpusDir } = parseCliArgs(process.argv.slice(2));

  if (dryRun) {
    const result = await ingestCorpus({ corpusDir, dryRun: true });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const missing = [];
  if (!geminiApiKey) missing.push("GEMINI_API_KEY");
  if (!supabaseUrl) missing.push("SUPABASE_URL (or EXPO_PUBLIC_SUPABASE_URL)");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const summary = await ingestCorpus({
    corpusDir,
    dryRun: false,
    supabase,
    embedder: ({ text, title }) =>
      generateGeminiEmbedding({ apiKey: geminiApiKey, text, title }),
  });

  console.log(JSON.stringify(summary, null, 2));
  if (summary.errors.length > 0) {
    process.exitCode = 1;
  }
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  main().catch((err) => {
    console.error(
      redactSecrets(err?.message ?? String(err), [
        process.env.GEMINI_API_KEY,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      ])
    );
    process.exit(1);
  });
}
