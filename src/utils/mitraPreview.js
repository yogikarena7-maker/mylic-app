import { formatDueDate, formatINR } from "./formatters";

/**
 * Grounded local preview responder for Milestone 3 (NO live Gemini API call).
 * Supports both English and Hindi prompts and returns language-appropriate preview text.
 */
export function getMitraPreviewReply({
  message,
  language = "en",
  plans = [],
  policies = [],
}) {
  const q = (message || "").trim().toLowerCase();
  const isHi = language === "hi";
  const findPlan = (idPart) =>
    plans.find(
      (p) =>
        (p.id || "").toLowerCase().includes(idPart) ||
        (p.name || "").toLowerCase().includes(idPart)
    );

  if (q.includes("compare") || q.includes("तुलना") || q.includes("बनाम")) {
    const umang = findPlan("umang");
    const labh = findPlan("labh");
    return {
      text: isHi
        ? "यहाँ सैंपल प्लान सूची से दोनों प्लान की संक्षिप्त तुलना है:"
        : "Here is a quick side-by-side preview from the sample plan catalogue:",
      comparison: [
        {
          title: umang?.name || "Jeevan Umang",
          tone: "lic",
          lines: isHi
            ? [
                umang?.term_label || "100 वर्ष तक",
                umang?.category || "Whole Life",
                "लक्ष्य: आजीवन आय अवधारणा",
              ]
            : [
                umang?.term_label || "Till age 100",
                umang?.category || "Whole Life",
                "Focus: lifelong income concept",
              ],
        },
        {
          title: labh?.name || "Jeevan Labh",
          tone: "emerald",
          lines: isHi
            ? [
                labh?.term_label || "16 / 21 / 25 वर्ष",
                labh?.category || "Endowment",
                "लक्ष्य: सीमित भुगतान एकमुश्त",
              ]
            : [
                labh?.term_label || "16 / 21 / 25 yrs",
                labh?.category || "Endowment",
                "Focus: limited-pay lump sum",
              ],
        },
      ],
    };
  }

  if (q.includes("child") || q.includes("kid") || q.includes("बच्च")) {
    const childPlan = findPlan("amritbaal");
    return {
      text: childPlan
        ? isHi
          ? `सैंपल सूची में ${childPlan.name} (प्लान ${childPlan.plan_number}) बाल श्रेणी में सूचीबद्ध है (${childPlan.term_label})। आधिकारिक शर्तें licindia.in पर सत्यापित करें।`
          : `In the sample catalogue, ${childPlan.name} (Plan ${childPlan.plan_number}) is listed under Child plans (${childPlan.term_label}). Note: sample details are unverified — check official terms on licindia.in.`
        : isHi
          ? "बाल शिक्षा प्लान्स के लिए प्लान्स टैब में बाल श्रेणी देखें।"
          : "Check the Child category in the Plans tab for sample child-education plans.",
      action: childPlan
        ? {
            type: "openPlan",
            label: isHi ? `${childPlan.name} देखें →` : `View ${childPlan.name} →`,
            plan: childPlan,
          }
        : null,
    };
  }

  if (
    q.includes("premium") ||
    q.includes("due") ||
    q.includes("प्रीमियम") ||
    q.includes("देय")
  ) {
    const nextDue = policies.find((p) => p.status !== "Paid up") || policies[0];
    if (!nextDue) {
      return {
        text: isHi
          ? "आपकी अभी कोई आगामी देय तिथि वाली सिंथेटिक डेमो पॉलिसी नहीं है।"
          : "You currently have no synthetic demo policies with an upcoming due date.",
        action: {
          type: "goTab",
          label: isHi ? "पॉलिसियाँ खोलें →" : "Open Policies →",
          tab: "policies",
        },
      };
    }
    return {
      text: isHi
        ? `आपका अगला सिंथेटिक डेमो प्रीमियम ${nextDue.plan_name} (${nextDue.synthetic_policy_no}) के लिए ${formatINR(nextDue.premium_amount)} है, देय तिथि ${formatDueDate(nextDue.next_due_date)}।`
        : `Your next synthetic demo premium is ${formatINR(nextDue.premium_amount)} for ${nextDue.plan_name} (${nextDue.synthetic_policy_no}), due ${formatDueDate(nextDue.next_due_date)}.`,
      action: {
        type: "goTab",
        label: isHi ? "पॉलिसियाँ खोलें →" : "Open Policies →",
        tab: "policies",
      },
    };
  }

  if (q.includes("loan") || q.includes("लोन") || q.includes("ऋण")) {
    return {
      text: isHi
        ? "सैंपल जानकारी: वास्तविक LIC एंडोमेंट/आजीवन पॉलिसियों में समर्पण मूल्य बनने पर पॉलिसी ऋण मिल सकता है। यह प्रोटोटाइप लाइव ऋण प्रक्रिया नहीं करता — आधिकारिक LIC पोर्टल देखें।"
        : "Sample concept: Endowment and whole-life policies may allow policy loans after acquiring surrender value in real LIC policies. This prototype does not process live loans — consult official LIC portals or an authorized advisor.",
    };
  }

  if (q.includes("enough") || q.includes("cover") || q.includes("कवर")) {
    const totalCover = policies.reduce(
      (sum, p) => sum + Number(p.sum_assured || 0),
      0
    );
    const termPlan = findPlan("techterm");
    return {
      text: isHi
        ? `आपकी सिंथेटिक डेमो पॉलिसियों का कुल कवर ${formatINR(totalCover)} है। विशेषज्ञ अक्सर एंडोमेंट के साथ शुद्ध टर्म कवर (वार्षिक आय का 10–15×) देखते हैं। आप प्लान्स में सैंपल टेक-टर्म देख सकते हैं।`
        : `Your synthetic demo policies total ${formatINR(totalCover)} in cover. Financial educators often compare pure term cover (10–15× annual income) alongside endowment plans. You can inspect the sample Tech-Term details in Plans.`,
      action: termPlan
        ? {
            type: "openPlan",
            label: isHi ? `${termPlan.name} देखें →` : `Explore ${termPlan.name} →`,
            plan: termPlan,
          }
        : null,
    };
  }

  const matchedPlan = plans.find((p) =>
    q.includes((p.name || "").toLowerCase())
  );
  if (matchedPlan) {
    return {
      text: `${matchedPlan.name} (${matchedPlan.plan_number}, ${matchedPlan.category}): ${matchedPlan.summary} (${matchedPlan.min_age}–${matchedPlan.max_age}, ${matchedPlan.term_label}).`,
      action: {
        type: "openPlan",
        label: isHi
          ? `${matchedPlan.name} खोलें →`
          : `Open ${matchedPlan.name} →`,
        plan: matchedPlan,
      },
    };
  }

  return {
    text: isHi
      ? "प्रीव्यू मोड: मैं आपके डेमो प्लान और सिंथेटिक पॉलिसी डेटा के आधार पर उत्तर देता हूँ। लाइव Gemini AI माइलस्टोन 4 में जुड़ेगा।"
      : "Preview Mode: I can answer using your synthetic policies and the 8 sample plans (try 'Compare Jeevan Umang vs Jeevan Labh' or 'When is my next premium?'). Live Gemini AI connects in Milestone 4.",
  };
}
