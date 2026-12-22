/**
 * Persistent pending payment idempotency store & server reconciliation logic.
 *
 * Designed for React Native `AsyncStorage` (injected by the caller) while remaining
 * pure and Node-testable across simulated app restarts and lost-response recovery.
 */

import {
  buildPendingAttemptKey,
  generateIdempotencyKey,
} from "./paymentResponse.js";

export const PENDING_PAYMENTS_STORAGE_PREFIX = "mylic:pending_payments:v1:";

export function getPendingPaymentsStorageKey(userId) {
  const safeUser = typeof userId === "string" ? userId.trim() : "";
  return safeUser ? `${PENDING_PAYMENTS_STORAGE_PREFIX}${safeUser}` : null;
}

export function createPendingPaymentStore({ storage, userId } = {}) {
  const storageKey = getPendingPaymentsStorageKey(userId);

  async function readMap() {
    if (!storage || !storageKey) return {};
    try {
      const raw = await storage.getItem(storageKey);
      if (!raw || typeof raw !== "string") return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      return parsed;
    } catch {
      return {};
    }
  }

  async function writeMap(nextMap) {
    if (!storage || !storageKey) return;
    const keys = Object.keys(nextMap);
    if (keys.length === 0) {
      if (typeof storage.removeItem === "function") {
        await storage.removeItem(storageKey);
      } else {
        await storage.setItem(storageKey, JSON.stringify({}));
      }
      return;
    }
    await storage.setItem(storageKey, JSON.stringify(nextMap));
  }

  return {
    storageKey,

    async loadAll() {
      const map = await readMap();
      return Object.values(map).filter(
        (entry) =>
          entry &&
          typeof entry === "object" &&
          typeof entry.policyId === "string" &&
          typeof entry.idempotencyKey === "string" &&
          entry.idempotencyKey.length >= 8
      );
    },

    async getForPolicy({ policyId, premiumsPaid }) {
      const map = await readMap();
      const exactKey = buildPendingAttemptKey({
        id: policyId,
        premiums_paid: premiumsPaid,
      });
      if (exactKey && map[exactKey]) {
        return map[exactKey];
      }
      // Also check any unresolved attempt for the same policyId across installments
      // (e.g. if policy refreshed after lost-response before pending store cleared).
      const matching = Object.values(map).filter(
        (entry) => entry && entry.policyId === policyId
      );
      if (matching.length === 0) return null;
      matching.sort((a, b) =>
        String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
      );
      return matching[0];
    },

    async savePendingAttempt({ policyId, premiumsPaid, idempotencyKey }) {
      if (!policyId || !idempotencyKey) return null;
      const attemptKey = buildPendingAttemptKey({
        id: policyId,
        premiums_paid: premiumsPaid,
      });
      if (!attemptKey) return null;

      const map = await readMap();
      const record = {
        attemptKey,
        userId: userId || null,
        policyId,
        premiumsPaidAtAttempt: Number(premiumsPaid ?? 0),
        idempotencyKey,
        createdAt: map[attemptKey]?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      map[attemptKey] = record;
      await writeMap(map);
      return record;
    },

    async clearPendingAttempt({ attemptKey = null, policyId = null, idempotencyKey = null } = {}) {
      const map = await readMap();
      let changed = false;

      if (attemptKey && map[attemptKey]) {
        delete map[attemptKey];
        changed = true;
      }

      if (idempotencyKey) {
        for (const key of Object.keys(map)) {
          const entry = map[key];
          if (
            entry &&
            entry.idempotencyKey === idempotencyKey &&
            (!policyId || entry.policyId === policyId)
          ) {
            delete map[key];
            changed = true;
          }
        }
      }

      if (changed) {
        await writeMap(map);
      }
      return changed;
    },
  };
}

/**
 * Queries known payments first, then calls `fetchPaymentByIdempotencyKey` if supplied.
 */
async function findRecordedPaymentForKey(
  idempotencyKey,
  payments = [],
  fetchPaymentByIdempotencyKey = null
) {
  const list = Array.isArray(payments) ? payments : [];
  const cachedMatch = list.find(
    (row) => row && row.idempotency_key === idempotencyKey
  );
  if (cachedMatch) {
    return { found: true, payment: cachedMatch, error: null };
  }

  if (typeof fetchPaymentByIdempotencyKey === "function") {
    try {
      const serverRes = await fetchPaymentByIdempotencyKey(idempotencyKey);
      if (serverRes?.error) {
        return { found: false, payment: null, error: serverRes.error };
      }
      if (serverRes?.payment) {
        return { found: true, payment: serverRes.payment, error: null };
      }
    } catch (err) {
      return { found: false, payment: null, error: err };
    }
  }

  return { found: false, payment: null, error: null };
}

/**
 * Reconciles all persisted pending attempts against refreshed/server payments.
 * Clears entries that are confirmed recorded on the server and preserves unresolved ones.
 */
export async function reconcilePendingAttempts({
  store,
  payments = [],
  fetchPaymentByIdempotencyKey = null,
}) {
  if (!store) {
    return { reconciled: [], pending: [], lookupErrors: 0 };
  }

  const entries = await store.loadAll();
  const reconciled = [];
  const pending = [];
  let lookupErrors = 0;

  for (const entry of entries) {
    const lookup = await findRecordedPaymentForKey(
      entry.idempotencyKey,
      payments,
      fetchPaymentByIdempotencyKey
    );

    if (lookup.found && lookup.payment) {
      await store.clearPendingAttempt({
        attemptKey: entry.attemptKey,
        policyId: entry.policyId,
        idempotencyKey: entry.idempotencyKey,
      });
      reconciled.push({ entry, payment: lookup.payment });
      continue;
    }

    if (lookup.error) {
      lookupErrors += 1;
    }
    pending.push(entry);
  }

  return { reconciled, pending, lookupErrors };
}

/**
 * Reconciles any existing pending attempt for `policy` with the server BEFORE
 * creating a new idempotency key for the same policy/installment.
 */
export async function prepareOrReconcilePolicyAttempt({
  store,
  policy,
  payments = [],
  fetchPaymentByIdempotencyKey = null,
}) {
  if (!policy?.id) {
    return { action: "invalid", idempotencyKey: null, attemptKey: null };
  }

  const currentPaid = Number(policy.premiums_paid ?? 0);
  const currentAttemptKey = buildPendingAttemptKey(policy);

  if (!store) {
    const freshKey = generateIdempotencyKey(policy.id);
    return {
      action: "ready",
      idempotencyKey: freshKey,
      attemptKey: currentAttemptKey,
      reused: false,
    };
  }

  const existing = await store.getForPolicy({
    policyId: policy.id,
    premiumsPaid: currentPaid,
  });

  if (existing) {
    const lookup = await findRecordedPaymentForKey(
      existing.idempotencyKey,
      payments,
      fetchPaymentByIdempotencyKey
    );

    if (lookup.found && lookup.payment) {
      await store.clearPendingAttempt({
        attemptKey: existing.attemptKey,
        policyId: existing.policyId,
        idempotencyKey: existing.idempotencyKey,
      });
      return {
        action: "reconciled_existing",
        payment: lookup.payment,
        idempotencyKey: existing.idempotencyKey,
        attemptKey: existing.attemptKey,
      };
    }

    // Same installment still unpaid on server (or offline during retry) -> MUST reuse original key.
    if (existing.premiumsPaidAtAttempt === currentPaid) {
      return {
        action: "ready",
        idempotencyKey: existing.idempotencyKey,
        attemptKey: existing.attemptKey,
        reused: true,
      };
    }

    // Installment count already moved forward AND server confirmed no row for old key -> clear stale entry.
    if (!lookup.error) {
      await store.clearPendingAttempt({
        attemptKey: existing.attemptKey,
        policyId: existing.policyId,
        idempotencyKey: existing.idempotencyKey,
      });
    } else {
      // Lookup errored while local count differs: preserve pending entry rather than creating conflicting state.
      return {
        action: "ready",
        idempotencyKey: existing.idempotencyKey,
        attemptKey: existing.attemptKey,
        reused: true,
      };
    }
  }

  const freshKey = generateIdempotencyKey(policy.id);
  await store.savePendingAttempt({
    policyId: policy.id,
    premiumsPaid: currentPaid,
    idempotencyKey: freshKey,
  });

  return {
    action: "ready",
    idempotencyKey: freshKey,
    attemptKey: currentAttemptKey,
    reused: false,
  };
}
