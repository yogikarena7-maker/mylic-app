/**
 * Runtime local notification adapter for MyLIC synthetic premium due-date reminders.
 * Wraps `expo-notifications` cleanly with graceful Expo Go fallback behavior.
 */

import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { syncPolicyRemindersWithAdapter } from "../utils/reminderPlan";

let handlerConfigured = false;
let syncQueue = Promise.resolve();

function enqueueReminderSync(taskFn) {
  const next = syncQueue.then(taskFn, taskFn);
  syncQueue = next.catch(() => {});
  return next;
}

function ensureNotificationHandlerConfigured() {
  if (handlerConfigured || Platform.OS === "web") return;
  try {
    if (typeof Notifications.setNotificationHandler === "function") {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
    }
    handlerConfigured = true;
  } catch {
    // Graceful no-op when runtime (e.g. restricted Expo Go / web) restricts handlers
  }
}

export async function syncLocalPolicyReminders({
  policies = [],
  remindersEnabled = false,
  language = "en",
  requestPermissionsIfNeeded = false,
} = {}) {
  if (Platform.OS === "web") {
    return {
      ok: true,
      supported: false,
      permissionStatus: "web_unsupported",
      scheduledCount: 0,
      cancelledCount: 0,
    };
  }

  ensureNotificationHandlerConfigured();

  return await enqueueReminderSync(() =>
    syncPolicyRemindersWithAdapter({
      notificationsApi: Notifications,
      policies,
      remindersEnabled,
      language,
      requestPermissionsIfNeeded,
      isAndroid: Platform.OS === "android",
    })
  );
}

export async function cancelAllLocalPolicyReminders() {
  if (Platform.OS === "web") return;
  return await enqueueReminderSync(() =>
    syncPolicyRemindersWithAdapter({
      notificationsApi: Notifications,
      policies: [],
      remindersEnabled: false,
      isAndroid: Platform.OS === "android",
    })
  );
}
