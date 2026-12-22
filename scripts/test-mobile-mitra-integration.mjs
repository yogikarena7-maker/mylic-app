#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { askMitraAssistant } from "../src/services/mitraService.js";
import {
  MAX_MITRA_MESSAGE_LENGTH,
  MITRA_ERROR_CODES,
  extractSupabaseFunctionError,
  normalizeMitraSources,
  normalizeMitraSuccessResponse,
  sanitizeSourceUrl,
  validateMitraMessage,
} from "../src/utils/mitraResponse.js";
import {
  parseInlineMarkdown,
  parseMarkdownBlocks,
} from "../src/utils/markdownParser.js";

const VALID_SESSION = {
  access_token: "user-jwt-token-sample",
  user: { id: "user-uuid-123" },
};

function makeMockSupabase({ invokeImpl }) {
  const calls = [];
  return {
    _calls: calls,
    functions: {
      async invoke(fnName, options) {
        calls.push({ fnName, options });
        return await invokeImpl(fnName, options);
      },
    },
  };
}

test("1-4. Request validation rejects empty, whitespace, non-string, and >2000 char messages before Edge invocation", async () => {
  const sb = makeMockSupabase({
    invokeImpl: async () => ({ data: { success: true, answer: "ok", sources: [], grounded: false }, error: null }),
  });

  for (const badMsg of [null, undefined, 123, "", "   \n\t  ", "a".repeat(MAX_MITRA_MESSAGE_LENGTH + 1)]) {
    const res = await askMitraAssistant({
      message: badMsg,
      language: "en",
      session: VALID_SESSION,
      supabaseClient: sb,
    });
    assert.equal(res.ok, false);
    assert.ok(
      res.errorCode === MITRA_ERROR_CODES.EMPTY_MESSAGE ||
        res.errorCode === MITRA_ERROR_CODES.MESSAGE_TOO_LONG
    );
  }
  assert.equal(sb._calls.length, 0, "Invalid inputs must never invoke Edge Function");

  const valid = validateMitraMessage("  What is grace period?  ");
  assert.equal(valid.valid, true);
  assert.equal(valid.message, "What is grace period?");

  const res = await askMitraAssistant({
    message: "  What is grace period?  ",
    language: "hi",
    session: VALID_SESSION,
    supabaseClient: sb,
  });
  assert.equal(res.ok, true);
  assert.equal(sb._calls.length, 1);
  assert.equal(sb._calls[0].fnName, "mitra");
  assert.deepEqual(sb._calls[0].options, {
    body: { message: "What is grace period?", language: "hi" },
  });
  assert.equal("user_id" in sb._calls[0].options.body, false);
  assert.equal("model" in sb._calls[0].options.body, false);
});

test("5-9. Handles RAG-grounded, policy-only, empty, multiple, and duplicate/unsafe sources", async () => {
  // Grounded with multiple + duplicate + unsafe URL sources
  const sbGrounded = makeMockSupabase({
    invokeImpl: async () => ({
      data: {
        success: true,
        answer: "Standard grace period is 30 days yearly and 15 days monthly.",
        grounded: true,
        sources: [
          {
            title: "Grace Period Guide",
            source_url: "https://policyholder.gov.in/web/guest/life-insurance",
            category: "insurance_concept",
            verification_status: "Verified",
            language: "en",
          },
          {
            title: "Grace Period Guide",
            source_url: "https://policyholder.gov.in/web/guest/life-insurance",
            category: "insurance_concept",
            verification_status: "Verified",
            language: "en",
          },
          {
            title: "XSS Attempt",
            source_url: "javascript:alert(1)",
            category: "insurance_concept",
            verification_status: "Unverified",
          },
        ],
      },
      error: null,
    }),
  });

  const groundedRes = await askMitraAssistant({
    message: "What is grace period?",
    language: "en",
    session: VALID_SESSION,
    supabaseClient: sbGrounded,
  });
  assert.equal(groundedRes.ok, true);
  assert.equal(groundedRes.grounded, true);
  assert.equal(groundedRes.sources.length, 2);
  assert.equal(groundedRes.sources[0].source_url, "https://policyholder.gov.in/web/guest/life-insurance");
  assert.equal(groundedRes.sources[1].source_url, null, "Unsafe URL scheme must be neutralized to null");
  assert.equal(sanitizeSourceUrl("file:///etc/passwd"), null);

  // Policy-only answer (grounded: false, sources: []) succeeds cleanly
  const sbPolicyOnly = makeMockSupabase({
    invokeImpl: async () => ({
      data: {
        success: true,
        answer: "Your demo policy status is In force with next due date 2026-12-15.",
        grounded: false,
        sources: [],
      },
      error: null,
    }),
  });
  const policyRes = await askMitraAssistant({
    message: "What is my policy status?",
    session: VALID_SESSION,
    supabaseClient: sbPolicyOnly,
  });
  assert.equal(policyRes.ok, true);
  assert.equal(policyRes.grounded, false);
  assert.deepEqual(policyRes.sources, []);

  // Defensive clamp: never report grounded=true when sources normalized to []
  const clamped = normalizeMitraSuccessResponse({
    success: true,
    answer: "Answer without valid sources",
    grounded: true,
    sources: [{ title: "" }],
  });
  assert.equal(clamped.ok, true);
  assert.equal(clamped.grounded, false);
  assert.deepEqual(clamped.sources, []);
  assert.equal(normalizeMitraSources("not-an-array").length, 0);
});

test("10-17. Normalizes malformed responses, missing/expired auth, HTTP 400/403/429/500/503, network, and timeouts", async () => {
  // Missing / malformed payloads
  for (const badData of [
    null,
    undefined,
    "{invalid-json",
    [],
    { success: true, answer: "   " },
    { success: true },
    { answer: "Missing success boolean" },
  ]) {
    const sbBad = makeMockSupabase({ invokeImpl: async () => ({ data: badData, error: null }) });
    const res = await askMitraAssistant({
      message: "Grace period?",
      session: VALID_SESSION,
      supabaseClient: sbBad,
    });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, MITRA_ERROR_CODES.INVALID_RESPONSE);
  }

  // Unauthenticated / missing session -> never calls Edge Function
  const sbNoAuth = makeMockSupabase({ invokeImpl: async () => ({ data: {}, error: null }) });
  const unauthRes = await askMitraAssistant({
    message: "Grace period?",
    session: null,
    supabaseClient: sbNoAuth,
  });
  assert.equal(unauthRes.ok, false);
  assert.equal(unauthRes.errorCode, MITRA_ERROR_CODES.UNAUTHENTICATED);
  assert.equal(sbNoAuth._calls.length, 0);

  // Supabase FunctionsHttpError shapes
  const makeHttpErr = (status, code) => ({
    name: "FunctionsHttpError",
    message: "Edge Function returned a non-2xx status code",
    context: new Response(JSON.stringify({ success: false, error: { code, message: "err" } }), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  });

  const errorMatrix = [
    [makeHttpErr(401, "UNAUTHORIZED"), MITRA_ERROR_CODES.SESSION_EXPIRED],
    [makeHttpErr(403, "FORBIDDEN"), MITRA_ERROR_CODES.FORBIDDEN],
    [makeHttpErr(400, "INVALID_MESSAGE"), MITRA_ERROR_CODES.INVALID_INPUT],
    [makeHttpErr(429, "RATE_LIMITED"), MITRA_ERROR_CODES.RATE_LIMITED],
    [makeHttpErr(503, "RAG_NOT_READY"), MITRA_ERROR_CODES.SERVICE_UNAVAILABLE],
    [makeHttpErr(503, "GENERATION_TIMEOUT"), MITRA_ERROR_CODES.TIMEOUT],
    [makeHttpErr(500, "INTERNAL_ERROR"), MITRA_ERROR_CODES.SERVER_ERROR],
    [{ name: "FunctionsFetchError", message: "Failed to send a request to the Edge Function" }, MITRA_ERROR_CODES.NETWORK_ERROR],
  ];

  for (const [errObj, expectedCode] of errorMatrix) {
    const gotCode = await extractSupabaseFunctionError(errObj);
    assert.equal(gotCode, expectedCode);

    const sbErr = makeMockSupabase({ invokeImpl: async () => ({ data: null, error: errObj }) });
    const res = await askMitraAssistant({
      message: "Grace period?",
      session: VALID_SESSION,
      supabaseClient: sbErr,
    });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, expectedCode);
  }

  // Client timeout protection (deterministic short timeout without slow wait)
  const sbHung = makeMockSupabase({ invokeImpl: () => new Promise(() => {}) });
  const timeoutRes = await askMitraAssistant({
    message: "Grace period?",
    session: VALID_SESSION,
    supabaseClient: sbHung,
    timeoutMs: 15,
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.errorCode, MITRA_ERROR_CODES.TIMEOUT);
});

test("18-20. Preview/not-configured mode, mobile security hygiene, duplicate-send guard & i18n keys verified", async () => {
  // Preview/unconfigured mode returns NOT_CONFIGURED cleanly without network invoke
  const sbUnconf = makeMockSupabase({ invokeImpl: async () => ({ data: {}, error: null }) });
  const previewModeRes = await askMitraAssistant({
    message: "Compare Jeevan Umang vs Jeevan Labh",
    session: null,
    supabaseClient: sbUnconf,
    isConfigured: false,
  });
  assert.equal(previewModeRes.ok, false);
  assert.equal(previewModeRes.errorCode, MITRA_ERROR_CODES.NOT_CONFIGURED);
  assert.equal(sbUnconf._calls.length, 0);

  // Mobile source static security & contract hygiene checks across all `src/` files
  const srcRoot = path.resolve(process.cwd(), "src");
  const jsFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".js")) jsFiles.push(full);
    }
  };
  walk(srcRoot);

  for (const file of jsFiles) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(process.cwd(), file);
    assert.ok(!content.includes("generativelanguage.googleapis.com"), `Direct Gemini URL found in ${rel}`);
    assert.ok(!content.includes("GEMINI_API_KEY"), `GEMINI_API_KEY referenced in mobile ${rel}`);
    assert.ok(!content.includes("SUPABASE_SERVICE_ROLE_KEY"), `Service role key referenced in mobile ${rel}`);
    assert.ok(!content.includes("rag_documents") && !content.includes("rag_chunks"), `Direct RAG table access in mobile ${rel}`);
    assert.ok(!content.includes("match_knowledge_chunks"), `Direct RAG RPC access in mobile ${rel}`);
    assert.ok(!/AIza[0-9A-Za-z_-]{20,}/.test(content), `Hardcoded Google API key pattern in ${rel}`);
    assert.ok(!/sb_secret_[0-9A-Za-z_-]{10,}/.test(content), `Hardcoded Supabase secret in ${rel}`);
  }

  // Verify Mitra duplicate-send lock, retry without duplicating user msg, and preview separation (across MainAppShell + MitraScreen)
  const screenSrc = fs.readFileSync(path.join(srcRoot, "screens/MitraScreen.js"), "utf8");
  const shellSrc = fs.readFileSync(path.join(srcRoot, "navigation/MainAppShell.js"), "utf8");
  const combinedMitraUiSrc = `${screenSrc}\n${shellSrc}`;
  assert.ok(
    combinedMitraUiSrc.includes("mitraInFlightRef.current") ||
      combinedMitraUiSrc.includes("inFlightRef.current"),
    "Mitra UI controller must prevent concurrent/duplicate sends"
  );
  assert.ok(combinedMitraUiSrc.includes("replaceErrorId"), "Retry must replace failed bubble without duplicating user message");
  assert.ok(combinedMitraUiSrc.includes("isPreview: true"), "Preview responses must be explicitly marked isPreview: true");

  // Verify EN/HI i18n key parity for Mitra AI keys
  const { TRANSLATIONS } = await import("../src/i18n/translations.js");
  for (const key of Object.keys(TRANSLATIONS.en).filter((k) => k.startsWith("mitra_"))) {
    assert.equal(typeof TRANSLATIONS.hi[key], "string", `Missing Hindi translation for ${key}`);
    assert.ok(TRANSLATIONS.hi[key].trim().length > 0, `Empty Hindi translation for ${key}`);
  }
});

test("21. Markdown parser strips ### / ** markers and structures English/Hindi blocks cleanly", () => {
  const sampleMd = [
    "### **Grace Period Rules**",
    "",
    "Under IRDAI norms, you get extra time:",
    "- **Yearly / Quarterly:** `30 days` grace period.",
    "* **Monthly (e-NACH):** *15 days* grace period.",
    "",
    "1. Check [LIC Portal](https://licindia.in/customer-services) first.",
    "2. Contact Grievance Officer before approaching Ombudsman.",
    "",
    "> **ग्रेस पीरियड:** मासिक मोड के लिए **15 दिन** और वार्षिक के लिए 30 दिन।",
  ].join("\n");

  const blocks = parseMarkdownBlocks(sampleMd);
  assert.equal(blocks.length, 5);
  assert.equal(blocks[0].type, "heading");
  assert.equal(blocks[0].level, 3);
  assert.equal(blocks[0].spans[0].type, "bold");
  assert.equal(blocks[0].spans[0].text, "Grace Period Rules");

  assert.equal(blocks[1].type, "paragraph");
  assert.equal(blocks[2].type, "bulletList");
  assert.equal(blocks[2].items.length, 2);
  assert.equal(blocks[2].items[0].spans[0].type, "bold");
  assert.equal(blocks[2].items[0].spans[2].type, "code");
  assert.equal(blocks[2].items[1].spans[2].type, "italic");

  assert.equal(blocks[3].type, "numberedList");
  assert.equal(blocks[3].items.length, 2);
  assert.equal(blocks[3].items[0].number, "1");
  assert.ok(blocks[3].items[0].spans.map((s) => s.text).join("").includes("LIC Portal (https://licindia.in/customer-services)"));

  assert.equal(blocks[4].type, "blockquote");
  const joinedAll = blocks
    .flatMap((b) => (b.spans ? b.spans : b.items ? b.items.flatMap((it) => it.spans) : []))
    .map((s) => s.text)
    .join(" ");
  assert.ok(!joinedAll.includes("###") && !joinedAll.includes("**"), "No raw ### or ** markers allowed");

  // Unclosed truncated ** marker stripped cleanly
  const truncated = parseInlineMarkdown("Coverage continues **when active");
  assert.equal(truncated.map((s) => s.text).join(""), "Coverage continues when active");

  // Verify ChatBubble uses flexShrink + minWidth: 0 layout guards and MarkdownMessage
  const bubbleSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/mitra/ChatBubble.js"),
    "utf8"
  );
  assert.ok(bubbleSrc.includes("parseMarkdownBlocks"));
  assert.ok(bubbleSrc.includes("flexShrink: 1, minWidth: 0"));
  assert.ok(bubbleSrc.includes("onSourcePress"));
});
