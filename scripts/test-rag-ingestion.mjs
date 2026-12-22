#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  EMBEDDING_TASK_TYPE,
  chunkText,
  computeContentHash,
  formatPgVector,
  generateGeminiEmbedding,
  ingestCorpus,
  loadCorpus,
  normalizeL2,
  redactSecrets,
  validateDocumentMetadata,
} from "./ingest-rag-docs.mjs";

function makeDeterministicVector(seed = 1) {
  const arr = new Array(EMBEDDING_DIMENSIONS).fill(0);
  arr[0] = seed;
  arr[1] = 2;
  arr[2] = 3;
  return arr;
}

function createMockSupabase(options = {}) {
  const docs = new Map(); // slug -> row
  const chunks = new Map(); // `${document_id}:${chunk_index}` -> row
  const events = [];
  let seq = 1;

  function findDocById(id) {
    for (const [slug, row] of docs.entries()) {
      if (row.id === id) return [slug, row];
    }
    return null;
  }

  return {
    _docs: docs,
    _chunks: chunks,
    _events: events,
    _options: options,
    from(table) {
      if (table === "rag_documents") {
        return {
          select() {
            return {
              eq(col, val) {
                return {
                  async maybeSingle() {
                    if (col !== "slug") throw new Error("Unexpected col");
                    return { data: docs.get(val) ?? null, error: null };
                  },
                };
              },
            };
          },
          upsert(row) {
            const existing = docs.get(row.slug);
            const saved = {
              id: existing?.id ?? `00000000-0000-0000-0000-${String(seq++).padStart(12, "0")}`,
              ...row,
            };
            docs.set(row.slug, saved);
            return {
              select() {
                return {
                  async single() {
                    return { data: { id: saved.id }, error: null };
                  },
                };
              },
            };
          },
          update(patch) {
            return {
              async eq(col, id) {
                if (col !== "id") throw new Error("Unexpected col");
                const found = findDocById(id);
                if (!found) return { error: { message: "Not found" } };
                if ("content_hash" in patch) {
                  events.push({ type: "docs.finalize", is_active: found[1].is_active });
                  if (options.failOnDocFinalize) {
                    return { error: { message: "Simulated document finalization failure" } };
                  }
                } else if ("is_active" in patch && Object.keys(patch).length === 1) {
                  events.push({ type: patch.is_active ? "docs.reactivate" : "docs.deactivate", is_active: patch.is_active });
                  if (patch.is_active && options.failOnDocReactivate) {
                    return { error: { message: "Simulated reactivation failure" } };
                  }
                }
                const [slug, existing] = found;
                docs.set(slug, { ...existing, ...patch });
                return { error: null };
              },
            };
          },
          delete() {
            return {
              async eq(col, id) {
                if (col !== "id") throw new Error("Unexpected col");
                const found = findDocById(id);
                if (found) {
                  docs.delete(found[0]);
                  for (const [k, c] of chunks.entries()) {
                    if (c.document_id === id) chunks.delete(k);
                  }
                }
                return { error: null };
              },
            };
          },
        };
      }

      if (table === "rag_chunks") {
        return {
          select(_cols, opts) {
            return {
              async eq(col, docId) {
                if (col !== "document_id") throw new Error("Unexpected col");
                const matching = [...chunks.values()].filter((c) => c.document_id === docId);
                if (opts?.head) return { count: matching.length, error: null };
                return { data: matching, count: matching.length, error: null };
              },
            };
          },
          async upsert(rows) {
            events.push({ type: "chunks.upsert", count: rows.length });
            if (options.failOnChunkUpsert) {
              return { error: { message: "Simulated chunk upsert failure" } };
            }
            for (const r of rows) {
              chunks.set(`${r.document_id}:${r.chunk_index}`, {
                id: `${r.document_id}:${r.chunk_index}`,
                ...r,
              });
            }
            return { error: null };
          },
          delete() {
            let filterDocId = null;
            let minChunkIdx = null;
            const chain = {
              eq(col, val) {
                if (col === "document_id") filterDocId = val;
                return chain;
              },
              gte(col, val) {
                if (col === "chunk_index") minChunkIdx = val;
                return chain;
              },
              async select() {
                events.push({ type: "chunks.delete", minChunkIdx });
                if (options.failOnChunkDelete) {
                  return { data: null, error: { message: "Simulated obsolete delete failure" } };
                }
                const removed = [];
                for (const [key, val] of chunks.entries()) {
                  if (val.document_id === filterDocId && val.chunk_index >= minChunkIdx) {
                    chunks.delete(key);
                    removed.push({ id: val.id });
                  }
                }
                return { data: removed, error: null };
              },
            };
            return chain;
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  };
}

test("curated corpus loads and validates all metadata and source files", () => {
  const docs = loadCorpus(path.resolve(process.cwd(), "docs/rag-corpus"));
  assert.equal(docs.length, 10);

  const slugs = new Set(docs.map((d) => d.slug));
  assert.equal(slugs.size, docs.length);

  for (const doc of docs) {
    assert.match(doc.content_hash, /^[a-f0-9]{64}$/);
    assert.ok(doc.chunks.length >= 1, `Expected >= 1 chunk for ${doc.slug}`);
    for (const chunk of doc.chunks) {
      assert.ok(chunk.trim().length >= 10);
    }
  }
});

test("chunkText splits long prose into ~1200-1600 char chunks with ~150 char overlap", () => {
  const sentence = "Life insurance grace period protects policyholders during temporary payment delays. ";
  const longText = sentence.repeat(42); // ~3,570 chars
  const chunks = chunkText(longText);

  assert.ok(chunks.length >= 3, `Expected >= 3 chunks, got ${chunks.length}`);
  for (let i = 0; i < chunks.length - 1; i++) {
    assert.ok(
      chunks[i].length >= 1150 && chunks[i].length <= 1600,
      `Chunk ${i} length ${chunks[i].length} outside expected window`
    );
    const tail = chunks[i].slice(-100);
    assert.ok(
      chunks[i + 1].includes(tail.trim().slice(-40)),
      `Expected overlap between chunk ${i} and ${i + 1}`
    );
  }
});

test("computeContentHash is deterministic and sensitive to edits", () => {
  const h1 = computeContentHash("Hello   \r\nWorld\n");
  const h2 = computeContentHash("Hello\nWorld");
  const h3 = computeContentHash("Hello\nWorld!");
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.length, 64);
});

test("normalizeL2 enforces 768 finite dimensions and produces unit length", () => {
  const normalized = normalizeL2(makeDeterministicVector(5));
  assert.equal(normalized.length, EMBEDDING_DIMENSIONS);
  const norm = Math.sqrt(normalized.reduce((acc, v) => acc + v * v, 0));
  assert.ok(Math.abs(norm - 1.0) < 1e-9);
  assert.match(formatPgVector(normalized), /^\[.*\]$/);

  assert.throws(() => normalizeL2([1, 2, 3]), /Expected 768-dimensional/);
  const withNaN = makeDeterministicVector(1);
  withNaN[10] = Number.NaN;
  assert.throws(() => normalizeL2(withNaN), /non-finite/);
  assert.throws(() => normalizeL2(new Array(768).fill(0)), /zero or non-finite L2 norm/);
});

test("validateDocumentMetadata rejects invalid fields and private data", () => {
  assert.throws(
    () =>
      validateDocumentMetadata({
        slug: "BAD SLUG",
        title: "Valid Title",
        category: "insurance_concept",
        language: "en",
        verification_status: "Verified",
        source_url: "https://irdai.gov.in/",
        retrieval_date: "2026-12-02",
        is_active: true,
      }),
    /Invalid slug/
  );

  assert.throws(
    () =>
      validateDocumentMetadata({
        slug: "valid-slug",
        title: "Contains customer_code leak",
        category: "insurance_concept",
        language: "en",
        verification_status: "Verified",
        source_url: "https://irdai.gov.in/",
        retrieval_date: "2026-12-02",
        is_active: true,
      }),
    /Private\/secret-like pattern/
  );
});

test("generateGeminiEmbedding uses RETRIEVAL_DOCUMENT, 768 dims, header auth, and normalizes", async () => {
  let capturedUrl = null;
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      async json() {
        return { embedding: { values: makeDeterministicVector(4) } };
      },
    };
  };

  const vec = await generateGeminiEmbedding({
    apiKey: "AIzaDummySecretKeyForUnitTestOnly12345",
    text: "Sample insurance text for embedding.",
    title: "Sample Title",
    fetchImpl: mockFetch,
  });

  assert.ok(capturedUrl.includes(EMBEDDING_MODEL));
  assert.ok(!capturedUrl.includes("AIzaDummy"), "API key must never appear in URL");
  assert.equal(capturedInit.headers["x-goog-api-key"], "AIzaDummySecretKeyForUnitTestOnly12345");
  const body = JSON.parse(capturedInit.body);
  assert.equal(body.taskType, EMBEDDING_TASK_TYPE);
  assert.equal(body.outputDimensionality, EMBEDDING_DIMENSIONS);
  assert.equal(vec.length, 768);
});

test("ingestCorpus is idempotent, cleans obsolete chunks, and protects against partial failure", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mylic-rag-test-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "sources"));
    const longBody = "Insurance policyholder protection clause explains grace periods clearly. ".repeat(35); // 2 chunks
    fs.writeFileSync(path.join(tmpDir, "sources/doc-one.md"), longBody, "utf8");
    fs.writeFileSync(
      path.join(tmpDir, "manifest.json"),
      JSON.stringify({
        documents: [
          {
            slug: "doc-one",
            title: "Doc One",
            category: "insurance_concept",
            language: "en",
            source_url: "https://www.irdai.gov.in/",
            retrieval_date: "2026-12-02",
            verification_status: "Verified Test",
            is_active: true,
            file: "sources/doc-one.md",
          },
        ],
      }),
      "utf8"
    );

    const supabase = createMockSupabase();
    let embedCalls = 0;
    const mockEmbedder = async ({ chunkIndex }) => {
      embedCalls += 1;
      return makeDeterministicVector(chunkIndex + 1);
    };

    // 1. Dry run should not call embedder or mutate DB
    const drySummary = await ingestCorpus({ corpusDir: tmpDir, dryRun: true });
    assert.equal(drySummary.documentsTotal, 1);
    assert.equal(drySummary.chunksGenerated, 2);
    assert.equal(embedCalls, 0);
    assert.equal(supabase._docs.size, 0);

    // 2. First live run inserts 1 doc and 2 chunks
    const run1 = await ingestCorpus({ corpusDir: tmpDir, supabase, embedder: mockEmbedder });
    assert.equal(run1.errors.length, 0);
    assert.equal(run1.documentsUpserted, 1);
    assert.equal(run1.chunksUpserted, 2);
    assert.equal(supabase._chunks.size, 2);
    assert.equal(embedCalls, 2);

    // 3. Second live run with unchanged doc skips embedding & writes
    const run2 = await ingestCorpus({ corpusDir: tmpDir, supabase, embedder: mockEmbedder });
    assert.equal(run2.documentsSkipped, 1);
    assert.equal(run2.documentsUpserted, 0);
    assert.equal(embedCalls, 2);

    // 4. Shorten doc to 1 chunk -> updates doc and deletes obsolete chunk_index 1
    fs.writeFileSync(
      path.join(tmpDir, "sources/doc-one.md"),
      "Short updated insurance concept text with valid length.",
      "utf8"
    );
    const run3 = await ingestCorpus({ corpusDir: tmpDir, supabase, embedder: mockEmbedder });
    assert.equal(run3.documentsUpserted, 1);
    assert.equal(run3.chunksUpserted, 1);
    assert.equal(run3.obsoleteChunksDeleted, 1);
    assert.equal(supabase._chunks.size, 1);
    assert.equal(embedCalls, 3);

    // 5. Partial embedder failure on changed doc leaves previous DB state intact
    fs.writeFileSync(path.join(tmpDir, "sources/doc-one.md"), longBody, "utf8");
    let failOnSecond = 0;
    const failingEmbedder = async () => {
      failOnSecond += 1;
      if (failOnSecond === 2) throw new Error("Transient Gemini error AIzaFakeSecretValue123456");
      return makeDeterministicVector(1);
    };
    const run4 = await ingestCorpus({ corpusDir: tmpDir, supabase, embedder: failingEmbedder });
    assert.equal(run4.errors.length, 1);
    assert.ok(!run4.errors[0].message.includes("AIzaFakeSecret"));
    assert.equal(supabase._chunks.size, 1, "Existing chunk must remain intact on embedder failure");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("ingestCorpus handles metadata-only updates, new-doc failure cleanup, and retryable cleanup recovery", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mylic-rag-recovery-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "sources"));
    const shortBody = "Updated concise insurance guidance text with sufficient length.";
    const longBody = "Insurance policyholder protection clause explains grace periods clearly. ".repeat(35);
    const writeManifest = (isActive = true) =>
      fs.writeFileSync(
        path.join(tmpDir, "manifest.json"),
        JSON.stringify({
          documents: [
            {
              slug: "doc-recovery",
              title: "Recovery Doc",
              category: "insurance_concept",
              language: "en",
              source_url: "https://www.irdai.gov.in/",
              retrieval_date: "2026-12-02",
              verification_status: "Verified Test",
              is_active: isActive,
              file: "sources/doc-recovery.md",
            },
          ],
        }),
        "utf8"
      );

    fs.writeFileSync(path.join(tmpDir, "sources/doc-recovery.md"), longBody, "utf8");
    writeManifest(true);

    let embedCalls = 0;
    const mockEmbedder = async () => {
      embedCalls += 1;
      return makeDeterministicVector(1);
    };

    // 1. Brand-new doc failure on chunk upsert removes orphan document row cleanly
    const dbFailNew = createMockSupabase({ failOnChunkUpsert: true });
    const failNew = await ingestCorpus({ corpusDir: tmpDir, supabase: dbFailNew, embedder: mockEmbedder });
    assert.equal(failNew.errors.length, 1);
    assert.equal(dbFailNew._docs.size, 0, "Orphan new rag_documents row must be deleted on failure");
    assert.equal(dbFailNew._chunks.size, 0);

    // 2. Normal seed (2 chunks)
    const db = createMockSupabase();
    await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(db._docs.get("doc-recovery").is_active, true);
    const callsAfterSeed = embedCalls;

    // 3. Metadata-only update (is_active -> false) updates DB without re-embedding
    writeManifest(false);
    const metaRun = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(metaRun.errors.length, 0);
    assert.equal(metaRun.documentsUpserted, 1);
    assert.equal(db._docs.get("doc-recovery").is_active, false);
    assert.equal(embedCalls, callsAfterSeed, "Metadata-only change must not re-embed chunks");

    // 4. Shorten doc while obsolete delete fails -> content_hash stays old so retry heals it
    fs.writeFileSync(path.join(tmpDir, "sources/doc-recovery.md"), shortBody, "utf8");
    db._options.failOnChunkDelete = true;
    const oldHash = db._docs.get("doc-recovery").content_hash;
    const failDelRun = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(failDelRun.errors.length, 1);
    assert.equal(db._docs.get("doc-recovery").content_hash, oldHash);
    assert.equal(db._chunks.size, 2);

    // Clear fault and retry -> obsolete trailing chunk is deleted cleanly
    db._options.failOnChunkDelete = false;
    const healRun = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(healRun.errors.length, 0);
    assert.equal(healRun.obsoleteChunksDeleted, 1);
    assert.equal(db._chunks.size, 1);

    // 5. Wrong dimension from embedder is rejected before mutating DB
    fs.writeFileSync(path.join(tmpDir, "sources/doc-recovery.md"), longBody, "utf8");
    const badDimRun = await ingestCorpus({
      corpusDir: tmpDir,
      supabase: db,
      embedder: async () => new Array(100).fill(1),
    });
    assert.equal(badDimRun.errors.length, 1);
    assert.match(badDimRun.errors[0].message, /Expected 768-dimensional/);
    assert.equal(db._chunks.size, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("existing active document temporarily deactivates before chunk replacement and stays inactive on any write failure", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mylic-rag-existing-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "sources"));
    const bodyV1 = "Initial active insurance guidance document with sufficient length. ".repeat(35);
    const bodyV2 = "Updated active insurance guidance document for reactivation check.";
    const writeManifest = (isActive = true) =>
      fs.writeFileSync(
        path.join(tmpDir, "manifest.json"),
        JSON.stringify({
          documents: [
            {
              slug: "doc-existing-active",
              title: "Existing Active Doc",
              category: "insurance_concept",
              language: "en",
              source_url: "https://policyholder.gov.in/",
              retrieval_date: "2026-12-02",
              verification_status: "Verified Test",
              is_active: isActive,
              file: "sources/doc-existing-active.md",
            },
          ],
        }),
        "utf8"
      );

    const mockEmbedder = async () => makeDeterministicVector(1);
    const db = createMockSupabase();

    // Seed initial active 2-chunk document
    fs.writeFileSync(path.join(tmpDir, "sources/doc-existing-active.md"), bodyV1, "utf8");
    writeManifest(true);
    const seedRes = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(seedRes.errors.length, 0);
    assert.equal(db._docs.get("doc-existing-active").is_active, true);
    const hashV1 = db._docs.get("doc-existing-active").content_hash;

    // 1. Existing active doc updated cleanly -> trace proves deactivate -> chunks -> finalize -> reactivate
    db._events.length = 0;
    fs.writeFileSync(path.join(tmpDir, "sources/doc-existing-active.md"), bodyV2, "utf8");
    const reactivateRes = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(reactivateRes.errors.length, 0);
    assert.equal(db._docs.get("doc-existing-active").is_active, true);
    assert.notEqual(db._docs.get("doc-existing-active").content_hash, hashV1);
    assert.deepEqual(
      db._events.map((e) => e.type),
      ["docs.deactivate", "chunks.upsert", "chunks.delete", "docs.finalize", "docs.reactivate"]
    );
    assert.equal(
      db._events.find((e) => e.type === "docs.finalize").is_active,
      false,
      "Document must remain inactive during finalization until reactivate succeeds"
    );

    // 2. Chunk-upsert failure on existing active doc leaves is_active=false and old content_hash
    fs.writeFileSync(path.join(tmpDir, "sources/doc-existing-active.md"), bodyV1, "utf8");
    const hashV2 = db._docs.get("doc-existing-active").content_hash;
    db._options.failOnChunkUpsert = true;
    const failUpsert = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(failUpsert.errors.length, 1);
    assert.equal(db._docs.get("doc-existing-active").is_active, false);
    assert.equal(db._docs.get("doc-existing-active").content_hash, hashV2);
    db._options.failOnChunkUpsert = false;

    // Retry repairs and reactivates
    const repairUpsert = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(repairUpsert.errors.length, 0);
    assert.equal(db._docs.get("doc-existing-active").is_active, true);
    assert.equal(db._docs.get("doc-existing-active").content_hash, hashV1);

    // 3. Obsolete-chunk delete failure on existing active doc leaves is_active=false until retry
    fs.writeFileSync(path.join(tmpDir, "sources/doc-existing-active.md"), bodyV2, "utf8");
    db._options.failOnChunkDelete = true;
    const failDel = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(failDel.errors.length, 1);
    assert.equal(db._docs.get("doc-existing-active").is_active, false);
    assert.equal(db._docs.get("doc-existing-active").content_hash, hashV1);
    db._options.failOnChunkDelete = false;

    const repairDel = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(repairDel.errors.length, 0);
    assert.equal(db._docs.get("doc-existing-active").is_active, true);
    assert.equal(db._chunks.size, 1);

    // 4. Finalization failure on existing active doc leaves is_active=false and old hash until retry
    fs.writeFileSync(path.join(tmpDir, "sources/doc-existing-active.md"), bodyV1, "utf8");
    db._options.failOnDocFinalize = true;
    const failFin = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(failFin.errors.length, 1);
    assert.equal(db._docs.get("doc-existing-active").is_active, false);
    assert.equal(db._docs.get("doc-existing-active").content_hash, hashV2);
    db._options.failOnDocFinalize = false;

    const repairFin = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: mockEmbedder });
    assert.equal(repairFin.errors.length, 0);
    assert.equal(db._docs.get("doc-existing-active").is_active, true);
    assert.equal(db._docs.get("doc-existing-active").content_hash, hashV1);
    assert.equal(db._chunks.size, 2);

    // 5. Final reactivation failure AFTER chunks & metadata/content_hash succeed -> retry reactivates without re-embedding
    let embedCallsBeforeReactivateTest = 0;
    const countedEmbedder = async () => {
      embedCallsBeforeReactivateTest += 1;
      return makeDeterministicVector(1);
    };
    fs.writeFileSync(path.join(tmpDir, "sources/doc-existing-active.md"), bodyV2, "utf8");
    db._options.failOnDocReactivate = true;
    const failReactivate = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: countedEmbedder });
    assert.equal(failReactivate.errors.length, 1);
    assert.equal(embedCallsBeforeReactivateTest, 1);
    assert.equal(db._docs.get("doc-existing-active").content_hash, hashV2, "content_hash must already be finalized");
    assert.equal(db._chunks.size, 1, "chunks must already be updated");
    assert.equal(db._docs.get("doc-existing-active").is_active, false, "doc must remain inactive after reactivation failure");
    db._options.failOnDocReactivate = false;

    const repairReactivate = await ingestCorpus({ corpusDir: tmpDir, supabase: db, embedder: countedEmbedder });
    assert.equal(repairReactivate.errors.length, 0);
    assert.equal(repairReactivate.documentsUpserted, 1);
    assert.equal(db._docs.get("doc-existing-active").is_active, true, "retry must reactivate doc when hash & chunks match");
    assert.equal(embedCallsBeforeReactivateTest, 1, "retry reactivation must not re-embed already-matching chunks");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("metadata/corpus validation rejects non-HTTPS URLs, invalid dates, email PII, and bad Hindi boundaries", async () => {
  assert.throws(
    () =>
      validateDocumentMetadata({
        slug: "bad-url",
        title: "Bad URL",
        category: "insurance_concept",
        language: "en",
        verification_status: "Verified",
        source_url: "http://irdai.gov.in/",
        retrieval_date: "2026-12-02",
        is_active: true,
      }),
    /must use https:\/\//
  );

  assert.throws(
    () =>
      validateDocumentMetadata({
        slug: "bad-cal",
        title: "Bad Date",
        category: "insurance_concept",
        language: "en",
        verification_status: "Verified",
        source_url: "https://irdai.gov.in/",
        retrieval_date: "2026-02-31",
        is_active: true,
      }),
    /Invalid calendar retrieval_date/
  );

  assert.throws(
    () =>
      validateDocumentMetadata({
        slug: "email-leak",
        title: "User alice@example.com policy summary",
        category: "insurance_concept",
        language: "en",
        verification_status: "Verified",
        source_url: null,
        retrieval_date: "2026-12-02",
        is_active: true,
      }),
    /Private\/secret-like pattern/
  );

  const hindiSentence = "जीवन बीमा पॉलिसी धारकों को ग्रेस पीरियड की सुरक्षा मिलती है। ";
  const hindiChunks = chunkText(hindiSentence.repeat(40));
  assert.ok(hindiChunks.length >= 2);
  assert.ok(hindiChunks[0].endsWith("।") || hindiChunks[0].length <= 1600);

  await assert.rejects(
    () =>
      generateGeminiEmbedding({
        apiKey: "AIzaSecretEchoedInHttpError1234567890",
        text: "Test",
        title: "Test",
        fetchImpl: async () => ({
          ok: false,
          status: 403,
          async text() {
            return "Denied for key AIzaSecretEchoedInHttpError1234567890";
          },
        }),
      }),
    (err) => !err.message.includes("AIzaSecretEchoedInHttpError") && err.message.includes("403")
  );
});

test("redactSecrets masks API keys, JWTs, and explicit secret values", () => {
  const scrubbed = redactSecrets(
    "Failed with key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123 and Bearer eyJhbGciOiJIUzI1NiJ9.payload123.sig123",
    ["custom-secret-token"]
  );
  assert.ok(!scrubbed.includes("AIzaSy"));
  assert.ok(!scrubbed.includes("eyJhbGci"));
  assert.equal(redactSecrets("err custom-secret-token", ["custom-secret-token"]), "err [REDACTED]");
});
