/**
 * Pure local notification planning & privacy-safe copy generator for
 * upcoming synthetic policy due dates.
 */

export const MYLIC_REMINDER_SOURCE = "mylic-due-reminder";
export const MYLIC_ANDROID_CHANNEL_ID = "mylic-demo-reminders";
export const REMINDER_LEAD_DAYS = [7, 1];
export const MAX_SCHEDULED_REMINDERS = 24;

function parseLocalDueAtNineAm(dateStr, offsetDaysBefore) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]) - Number(offsetDaysBefore || 0);
  const target = new Date(year, month, day, 9, 0, 0, 0);
  if (Number.isNaN(target.getTime())) return null;
  return target;
}

export function buildReminderSchedulePlan({
  policies = [],
  remindersEnabled = false,
  language = "en",
  nowDate = new Date(),
  leadDaysList = REMINDER_LEAD_DAYS,
} = {}) {
  if (!remindersEnabled || !Array.isArray(policies) || policies.length === 0) {
    return [];
  }

  const isHindi = language === "hi";
  const nowMs = nowDate.getTime();
  const planItems = [];

  const unpaidPolicies = policies.filter((p) => {
    if (!p?.id || !p.next_due_date) return false;
    const total = Number(p.total_premiums ?? 0);
    const paid = Number(p.premiums_paid ?? 0);
    return p.status !== "Paid up" && !(total > 0 && paid >= total);
  });

  for (const policy of unpaidPolicies) {
    const planName = String(policy.plan_name || "Synthetic Policy").slice(0, 80);

    for (const leadDays of leadDaysList) {
      const triggerDate = parseLocalDueAtNineAm(policy.next_due_date, leadDays);
      if (!triggerDate || triggerDate.getTime() <= nowMs + 60 * 1000) {
        continue;
      }

      const title = isHindi
        ? "MyLIC डेमो प्रीमियम रिमाइंडर"
        : "MyLIC Demo Premium Reminder";

      let body;
      if (isHindi) {
        body =
          leadDays === 1
            ? `${planName} का डेमो प्रीमियम कल देय है। (शैक्षणिक प्रोटोटाइप)`
            : `${planName} का डेमो प्रीमियम ${leadDays} दिनों में देय है। (शैक्षणिक प्रोटोटाइप)`;
      } else {
        body =
          leadDays === 1
            ? `Demo premium due tomorrow for ${planName}. (Academic prototype)`
            : `Demo premium due in ${leadDays} days for ${planName}. (Academic prototype)`;
      }

      planItems.push({
        key: `${MYLIC_REMINDER_SOURCE}:${policy.id}:${leadDays}`,
        policyId: policy.id,
        leadDays,
        triggerTimestampMs: triggerDate.getTime(),
        title,
        body,
        data: {
          source: MYLIC_REMINDER_SOURCE,
          policyId: policy.id,
          leadDays,
        },
      });
    }
  }

  planItems.sort((a, b) => a.triggerTimestampMs - b.triggerTimestampMs);
  return planItems.slice(0, MAX_SCHEDULED_REMINDERS);
}

/**
 * Cancels previously scheduled MyLIC due-date reminders via `notificationsApi`,
 * then schedules updated future triggers when `remindersEnabled === true`.
 * Dependency-injected so scheduling/cancellation logic can be tested under Node.
 */
export async function syncPolicyRemindersWithAdapter({
  notificationsApi,
  policies = [],
  remindersEnabled = false,
  language = "en",
  requestPermissionsIfNeeded = false,
  isAndroid = false,
  nowDate = new Date(),
} = {}) {
  if (!notificationsApi) {
    return { ok: false, supported: false, permissionStatus: "unavailable", scheduledCount: 0, cancelledCount: 0 };
  }

  let cancelledCount = 0;
  try {
    const existing = await notificationsApi.getAllScheduledNotificationsAsync?.();
    if (Array.isArray(existing)) {
      for (const item of existing) {
        if (item?.content?.data?.source === MYLIC_REMINDER_SOURCE && item?.identifier) {
          await notificationsApi.cancelScheduledNotificationAsync?.(item.identifier);
          cancelledCount += 1;
        }
      }
    }
  } catch {
    // Graceful fallback if Expo Go or platform limits listing/cancelling
  }

  if (!remindersEnabled) {
    return {
      ok: true,
      supported: true,
      permissionStatus: "disabled",
      scheduledCount: 0,
      cancelledCount,
    };
  }

  try {
    if (isAndroid && typeof notificationsApi.setNotificationChannelAsync === "function") {
      await notificationsApi.setNotificationChannelAsync(MYLIC_ANDROID_CHANNEL_ID, {
        name: "Demo Premium Reminders",
        importance: notificationsApi.AndroidImportance?.DEFAULT ?? 3,
      });
    }

    let perm = await notificationsApi.getPermissionsAsync?.();
    let granted = perm?.granted === true || perm?.status === "granted";

    if (!granted && requestPermissionsIfNeeded && typeof notificationsApi.requestPermissionsAsync === "function") {
      perm = await notificationsApi.requestPermissionsAsync();
      granted = perm?.granted === true || perm?.status === "granted";
    }

    if (!granted) {
      return {
        ok: false,
        supported: true,
        permissionStatus: "denied",
        scheduledCount: 0,
        cancelledCount,
      };
    }

    const plan = buildReminderSchedulePlan({
      policies,
      remindersEnabled: true,
      language,
      nowDate,
    });

    const dateTriggerType =
      notificationsApi.SchedulableTriggerInputTypes?.DATE ?? "date";

    let scheduledCount = 0;
    for (const item of plan) {
      await notificationsApi.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          data: item.data,
        },
        trigger: {
          type: dateTriggerType,
          date: new Date(item.triggerTimestampMs),
          ...(isAndroid ? { channelId: MYLIC_ANDROID_CHANNEL_ID } : {}),
        },
      });
      scheduledCount += 1;
    }

    return {
      ok: true,
      supported: true,
      permissionStatus: "granted",
      scheduledCount,
      cancelledCount,
    };
  } catch (err) {
    return {
      ok: false,
      supported: false,
      permissionStatus: "limited",
      scheduledCount: 0,
      cancelledCount,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}
