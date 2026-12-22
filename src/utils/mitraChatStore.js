/**
 * Per-user AsyncStorage persistence for Mitra AI conversation history.
 *
 * Keeps zero database schema changes, isolates history strictly by `userId`,
 * strips transient typing/error states, and tolerates corrupt storage safely.
 */

import { normalizeMitraSources } from "./mitraResponse.js";

export const MITRA_CHAT_STORAGE_PREFIX = "mylic:mitra_chat:v1:";
export const MAX_MITRA_PERSISTED_MESSAGES = 60;

export function getMitraChatStorageKey(userId) {
  const safeId = typeof userId === "string" ? userId.trim() : "";
  return safeId ? `${MITRA_CHAT_STORAGE_PREFIX}${safeId}` : null;
}

export function sanitizePersistedMessages(rawMessages) {
  if (!Array.isArray(rawMessages)) return [];

  const sanitized = [];
  for (const msg of rawMessages) {
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) continue;
    if (msg.id === "welcome" || msg.typing === true || msg.isError === true) {
      continue;
    }

    const from = msg.from === "me" ? "me" : msg.from === "ai" ? "ai" : null;
    const text = typeof msg.text === "string" ? msg.text.trim() : "";
    const id = typeof msg.id === "string" && msg.id.trim() ? msg.id.trim() : "";

    if (!from || !text || !id) continue;

    if (from === "me") {
      sanitized.push({ id, from: "me", text });
      continue;
    }

    const sources = normalizeMitraSources(msg.sources);
    const entry = {
      id,
      from: "ai",
      text,
      sources,
      grounded: msg.grounded === true && sources.length > 0,
      isPreview: msg.isPreview === true,
    };

    if (msg.action && typeof msg.action === "object" && !Array.isArray(msg.action)) {
      entry.action = msg.action;
    }

    sanitized.push(entry);
  }

  if (sanitized.length > MAX_MITRA_PERSISTED_MESSAGES) {
    return sanitized.slice(-MAX_MITRA_PERSISTED_MESSAGES);
  }
  return sanitized;
}

export function buildWelcomeMessage(welcomeText) {
  return {
    id: "welcome",
    from: "ai",
    text: String(welcomeText || ""),
  };
}

export function createMitraChatStore({ storage, userId } = {}) {
  const storageKey = getMitraChatStorageKey(userId);

  return {
    storageKey,

    async loadHistory() {
      if (!storage || !storageKey) return [];
      try {
        const raw = await storage.getItem(storageKey);
        if (!raw || typeof raw !== "string") return [];
        const parsed = JSON.parse(raw);
        return sanitizePersistedMessages(parsed);
      } catch {
        return [];
      }
    },

    async saveHistory(messages) {
      if (!storage || !storageKey) return [];
      const sanitized = sanitizePersistedMessages(messages);
      if (sanitized.length === 0) {
        if (typeof storage.removeItem === "function") {
          await storage.removeItem(storageKey);
        } else {
          await storage.setItem(storageKey, JSON.stringify([]));
        }
        return sanitized;
      }
      await storage.setItem(storageKey, JSON.stringify(sanitized));
      return sanitized;
    },

    async clearHistory() {
      if (!storage || !storageKey) return;
      if (typeof storage.removeItem === "function") {
        await storage.removeItem(storageKey);
      } else {
        await storage.setItem(storageKey, JSON.stringify([]));
      }
    },
  };
}
