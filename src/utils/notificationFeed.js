/**
 * Pure builder for the Home Notifications feed derived from synthetic policies,
 * recorded demo payments, and user reminder preferences.
 */

export const DUE_ALERT_WINDOW_DAYS = 45;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getDaysUntilDue(nextDueDate, nowDate = new Date()) {
  if (!nextDueDate || typeof nextDueDate !== "string") return null;
  const datePart = String(nextDueDate).slice(0, 10);
  const parts = datePart.split("-");
  let due;
  if (parts.length === 3) {
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    due = new Date(year, month, day);
  } else {
    due = new Date(nextDueDate);
  }
  if (Number.isNaN(due.getTime())) return null;

  const today = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  );
  return Math.round((due.getTime() - today.getTime()) / MS_PER_DAY);
}

export function buildNotificationFeed({
  policies = [],
  payments = [],
  remindersEnabled = false,
  nowDate = new Date(),
  dueWindowDays = DUE_ALERT_WINDOW_DAYS,
} = {}) {
  const safePolicies = Array.isArray(policies) ? policies : [];
  const safePayments = Array.isArray(payments) ? payments : [];
  const policyById = {};

  for (const policy of safePolicies) {
    if (policy?.id) {
      policyById[policy.id] = policy;
    }
  }

  const dueAlerts = [];
  for (const policy of safePolicies) {
    if (!policy?.id) continue;
    const total = Number(policy.total_premiums ?? 0);
    const paid = Number(policy.premiums_paid ?? 0);
    const isPaidUp =
      policy.status === "Paid up" || (total > 0 && paid >= total);
    if (isPaidUp) continue;

    const daysRemaining = getDaysUntilDue(policy.next_due_date, nowDate);
    const includeAlert =
      policy.status === "Due soon" ||
      (daysRemaining !== null && daysRemaining <= dueWindowDays);

    if (!includeAlert) continue;

    const severity =
      daysRemaining !== null && daysRemaining < 0
        ? "overdue"
        : (daysRemaining !== null && daysRemaining <= 15) ||
            policy.status === "Due soon"
          ? "due_soon"
          : "upcoming";

    dueAlerts.push({
      id: `due-${policy.id}`,
      type: severity,
      policyId: policy.id,
      policy,
      planName: policy.plan_name || "Synthetic Policy",
      syntheticPolicyNo: policy.synthetic_policy_no || "",
      amount: Number(policy.premium_amount ?? 0),
      currency: policy.currency || "INR",
      dueDate: policy.next_due_date,
      daysRemaining: daysRemaining ?? 0,
    });
  }

  dueAlerts.sort((a, b) => a.daysRemaining - b.daysRemaining);

  const paymentAlerts = [...safePayments]
    .filter((p) => p && p.id && p.reference_id)
    .sort((a, b) =>
      String(b.paid_at || "").localeCompare(String(a.paid_at || ""))
    )
    .slice(0, 5)
    .map((payment) => {
      const parentPolicy = policyById[payment.policy_id] || null;
      return {
        id: `pay-${payment.id}`,
        type: "payment_recorded",
        paymentId: payment.id,
        policyId: payment.policy_id,
        payment,
        policy: parentPolicy,
        planName: parentPolicy?.plan_name || "Synthetic Policy",
        syntheticPolicyNo: parentPolicy?.synthetic_policy_no || "",
        referenceId: payment.reference_id,
        amount: Number(payment.amount ?? 0),
        currency: payment.currency || "INR",
        mode: payment.mode || "simulated_demo",
        status: payment.status || "simulated_success",
        paidAt: payment.paid_at || null,
      };
    });

  const unreadBadgeCount = dueAlerts.filter(
    (a) => a.type === "overdue" || a.type === "due_soon"
  ).length;

  return {
    dueAlerts,
    paymentAlerts,
    remindersEnabled: Boolean(remindersEnabled),
    unreadBadgeCount,
    totalAlertsCount: dueAlerts.length + paymentAlerts.length,
  };
}
