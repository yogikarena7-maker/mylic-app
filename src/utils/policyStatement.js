/**
 * Pure aggregator & text formatter for the consolidated Synthetic Policy &
 * Premium Statement (replacing the static Paid Certificate placeholder).
 */

function formatStatementINR(amount) {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "₹0";
  try {
    return `₹${Math.round(num).toLocaleString("en-IN")}`;
  } catch {
    return `₹${Math.round(num)}`;
  }
}

function formatStatementDate(dateStr) {
  if (!dateStr) return "—";
  return String(dateStr).slice(0, 10);
}

export function buildPolicyStatement({
  profile = null,
  userEmail = null,
  policies = [],
  payments = [],
  generatedAt = new Date(),
} = {}) {
  const safePolicies = Array.isArray(policies) ? policies : [];
  const safePayments = Array.isArray(payments) ? payments : [];

  const policyById = {};
  const paymentsByPolicyId = {};
  for (const policy of safePolicies) {
    if (policy?.id) {
      policyById[policy.id] = policy;
      paymentsByPolicyId[policy.id] = [];
    }
  }

  for (const pay of safePayments) {
    if (pay?.policy_id && paymentsByPolicyId[pay.policy_id]) {
      paymentsByPolicyId[pay.policy_id].push(pay);
    }
  }

  const totalCoverINR = safePolicies.reduce(
    (sum, p) => sum + Number(p?.sum_assured ?? 0),
    0
  );
  const totalRecordedDemoPaidINR = safePayments.reduce(
    (sum, pay) => sum + Number(pay?.amount ?? 0),
    0
  );
  const activeCount = safePolicies.filter((p) => p?.status !== "Paid up").length;
  const paidUpCount = safePolicies.length - activeCount;

  const policyRows = [...safePolicies]
    .sort((a, b) =>
      String(a?.next_due_date || "").localeCompare(String(b?.next_due_date || ""))
    )
    .map((policy) => {
      const policyPayments = [...(paymentsByPolicyId[policy.id] || [])].sort(
        (a, b) => String(b.paid_at || "").localeCompare(String(a.paid_at || ""))
      );
      const paidAmountSum = policyPayments.reduce(
        (sum, pay) => sum + Number(pay?.amount ?? 0),
        0
      );
      return {
        policy,
        id: policy.id,
        planName: policy.plan_name || "Synthetic Policy",
        syntheticPolicyNo: policy.synthetic_policy_no || "—",
        sumAssured: Number(policy.sum_assured ?? 0),
        premiumAmount: Number(policy.premium_amount ?? 0),
        paymentMode: policy.payment_mode || "Yearly",
        nextDueDate: policy.next_due_date || null,
        premiumsPaid: Number(policy.premiums_paid ?? 0),
        totalPremiums: Number(policy.total_premiums ?? 0),
        status: policy.status || "In force",
        recordedPaymentsCount: policyPayments.length,
        recordedPaidTotal: paidAmountSum,
        latestReferenceId: policyPayments[0]?.reference_id || null,
      };
    });

  const ledgerRows = [...safePayments]
    .filter((pay) => pay && pay.id)
    .sort((a, b) =>
      String(b.paid_at || "").localeCompare(String(a.paid_at || ""))
    )
    .map((pay) => {
      const parent = policyById[pay.policy_id] || null;
      return {
        payment: pay,
        policy: parent,
        id: pay.id,
        referenceId: pay.reference_id || "—",
        planName: parent?.plan_name || "Synthetic Policy",
        syntheticPolicyNo: parent?.synthetic_policy_no || "—",
        amount: Number(pay.amount ?? 0),
        currency: pay.currency || "INR",
        mode: pay.mode || "simulated_demo",
        status: pay.status || "simulated_success",
        paidAt: pay.paid_at ? String(pay.paid_at).slice(0, 10) : "—",
      };
    });

  return {
    generatedDate: generatedAt.toISOString().slice(0, 10),
    customerName: profile?.full_name || userEmail || "Demo Customer",
    customerCode: profile?.demo_customer_code || "DEMO-PROFILE",
    totalCoverINR,
    policyCount: safePolicies.length,
    activeCount,
    paidUpCount,
    totalRecordedDemoPaidINR,
    totalPaymentsCount: ledgerRows.length,
    policyRows,
    ledgerRows,
  };
}

function formatStatementLocalDate(dateInput) {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput).slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatPolicyStatementShareText(statement, language = "en") {
  if (!statement) return "";
  if (language === "hi") {
    const lines = [
      "MyLIC — सिंथेटिक शैक्षणिक पॉलिसी एवं प्रीमियम विवरण",
      "सूचना: केवल सैंपल सिंथेटिक डेटा। आयकर (धारा 80C) या कानूनी उपयोग हेतु मान्य नहीं।",
      `तिथि: ${statement.generatedDate}`,
      `ग्राहक: ${statement.customerName} (${statement.customerCode})`,
      `कुल सिंथेटिक कवर: ${formatStatementINR(statement.totalCoverINR)} (${statement.policyCount} पॉलिसियाँ)`,
      `दर्ज सिंथेटिक भुगतान: ${formatStatementINR(statement.totalRecordedDemoPaidINR)} (${statement.totalPaymentsCount} रसीदें)`,
      "",
      "--- पॉलिसियाँ ---",
    ];

    for (const row of statement.policyRows) {
      lines.push(
        `• ${row.planName} [${row.syntheticPolicyNo}] | ${row.status} | चुकता ${row.premiumsPaid}/${row.totalPremiums} | प्रीमियम ${formatStatementINR(row.premiumAmount)} (${row.paymentMode}) | आगामी देय: ${formatStatementDate(row.nextDueDate)}`
      );
    }

    lines.push("", "--- दर्ज सिंथेटिक भुगतान ---");
    if (statement.ledgerRows.length === 0) {
      lines.push("अभी तक कोई सिंथेटिक भुगतान दर्ज नहीं है।");
    } else {
      for (const item of statement.ledgerRows) {
        lines.push(
          `• ${formatStatementLocalDate(item.payment?.paid_at || item.paidAt)} | ${item.referenceId} | ${item.syntheticPolicyNo} | ${formatStatementINR(item.amount)} (${item.mode})`
        );
      }
    }
    return lines.join("\n");
  }

  const lines = [
    "MyLIC — Synthetic Academic Policy & Premium Statement",
    "NOTICE: Sample synthetic data only. Not valid for tax (Section 80C) or legal use.",
    `Generated: ${statement.generatedDate}`,
    `Customer: ${statement.customerName} (${statement.customerCode})`,
    `Total Synthetic Cover: ${formatStatementINR(statement.totalCoverINR)} across ${statement.policyCount} policies`,
    `Total Simulated Payments Recorded: ${formatStatementINR(statement.totalRecordedDemoPaidINR)} (${statement.totalPaymentsCount} receipts)`,
    "",
    "--- Policies ---",
  ];

  for (const row of statement.policyRows) {
    lines.push(
      `• ${row.planName} [${row.syntheticPolicyNo}] | ${row.status} | Paid ${row.premiumsPaid}/${row.totalPremiums} | Premium ${formatStatementINR(row.premiumAmount)} (${row.paymentMode}) | Next due: ${formatStatementDate(row.nextDueDate)}`
    );
  }

  lines.push("", "--- Recorded Simulated Payments ---");
  if (statement.ledgerRows.length === 0) {
    lines.push("No simulated payments recorded yet.");
  } else {
    for (const item of statement.ledgerRows) {
      lines.push(
        `• ${formatStatementLocalDate(item.payment?.paid_at || item.paidAt)} | ${item.referenceId} | ${item.syntheticPolicyNo} | ${formatStatementINR(item.amount)} (${item.mode})`
      );
    }
  }

  return lines.join("\n");
}
