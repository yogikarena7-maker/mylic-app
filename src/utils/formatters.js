import {
  Baby,
  ChartCandlestick,
  Gift,
  Infinity as InfinityIcon,
  Landmark,
  Shield,
  Sun,
  TrendingUp,
} from "lucide-react-native";
import { PLAN_GRADIENTS } from "../theme/colors";

const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_HI = [
  "जन",
  "फ़र",
  "मार्च",
  "अप्रै",
  "मई",
  "जून",
  "जुल",
  "अग",
  "सित",
  "अक्टू",
  "नव",
  "दिस",
];

const PLAN_ICON_MAP = {
  infinity: InfinityIcon,
  sun: Sun,
  "trending-up": TrendingUp,
  shield: Shield,
  gift: Gift,
  baby: Baby,
  landmark: Landmark,
  "chart-candlestick": ChartCandlestick,
};

/**
 * Formats a numeric value using Indian numbering system (e.g. ₹75,00,000).
 */
export function formatINR(value) {
  const rounded = Math.round(Number(value) || 0);
  const absStr = Math.abs(rounded).toString();
  const sign = rounded < 0 ? "-" : "";

  if (absStr.length <= 3) {
    return `${sign}₹${absStr}`;
  }

  const lastThree = absStr.slice(-3);
  const rest = absStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${sign}₹${rest},${lastThree}`;
}

/**
 * Compact INR helper for subtitles (e.g. ₹75L).
 */
export function formatCompactINR(value) {
  const num = Number(value) || 0;
  if (num >= 10000000) {
    const cr = num / 10000000;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(1)}Cr`;
  }
  if (num >= 100000) {
    const lakhs = num / 100000;
    return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
  }
  return formatINR(num);
}

function parseLocalDate(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const parts = dateStr.split("-");
  if (parts.length !== 3) {
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!year || month < 0 || !day) return null;
  return new Date(year, month, day);
}

function formatDateObj(dt, language = "en") {
  const dd = String(dt.getDate()).padStart(2, "0");
  const months = language === "hi" ? MONTHS_HI : MONTHS_EN;
  const mon = months[dt.getMonth()] || MONTHS_EN[dt.getMonth()];
  return `${dd} ${mon} ${dt.getFullYear()}`;
}

/**
 * Formats ISO date string (YYYY-MM-DD) as "12 Dec 2026" in local calendar.
 */
export function formatDueDate(dateStr, language = "en") {
  const dt = parseLocalDate(dateStr);
  if (!dt) return dateStr || "—";
  return formatDateObj(dt, language);
}

/**
 * Formats an ISO timestamp string into local date (e.g. "03 Dec 2026").
 */
export function formatLocalDateFromTimestamp(timestampStr, language = "en") {
  if (!timestampStr) return "—";
  const parsed = new Date(timestampStr);
  if (Number.isNaN(parsed.getTime())) {
    return formatDueDate(String(timestampStr).slice(0, 10), language);
  }
  return formatDateObj(parsed, language);
}

export function translatePlanCategory(category, t) {
  if (!t || !category) return category || "";
  if (category === "Endowment") return t("cat_endowment");
  if (category === "Whole Life") return t("cat_whole_life");
  if (category === "Term") return t("cat_term");
  if (category === "Child") return t("cat_child");
  if (category === "Pension") return t("cat_pension");
  if (category === "ULIP") return t("cat_ulip");
  return category;
}

export function translatePolicyStatus(status, t) {
  if (!t) return status || "";
  if (status === "Due soon") return t("status_due_soon");
  if (status === "Paid up") return t("status_paid_up");
  return t("status_in_force");
}

export function translatePolicyPaymentMode(mode, t) {
  if (!t) return mode || "";
  if (mode === "Yearly") return t("mode_yearly");
  if (mode === "Monthly") return t("mode_monthly");
  if (mode === "Half-Yearly") return t("mode_half_yearly");
  if (mode === "Quarterly") return t("mode_quarterly");
  if (mode === "simulated_demo") return t("pay_mode_code_simulated");
  if (mode === "razorpay_test") return t("pay_mode_code_razorpay_test");
  return mode || "";
}

export function translatePaymentRecordStatus(status, t) {
  if (!t) return status || "";
  if (status === "simulated_success") return t("pay_status_simulated_success");
  if (status === "failed") return t("pay_status_failed");
  return status || "";
}

/**
 * Computes calendar days difference between local today and next_due_date.
 */
export function getDueCountdown(dateStr) {
  const due = parseLocalDate(dateStr);
  if (!due) {
    return { days: null, label: "Upcoming demo premium", isUrgent: false };
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);

  if (diffDays === 0) {
    return { days: 0, label: "Premium due today", isUrgent: true };
  }
  if (diffDays === 1) {
    return { days: 1, label: "Premium due in 1 day", isUrgent: true };
  }
  if (diffDays > 1) {
    return {
      days: diffDays,
      label: `Premium due in ${diffDays} days`,
      isUrgent: diffDays <= 30,
    };
  }
  const overdue = Math.abs(diffDays);
  return {
    days: diffDays,
    label: `Overdue by ${overdue} ${overdue === 1 ? "day" : "days"}`,
    isUrgent: true,
  };
}

export function getGradientColors(gradientToken) {
  return PLAN_GRADIENTS[gradientToken] || ["#323e86", "#3d4a9a"];
}

export function getPlanIconComponent(iconName) {
  return PLAN_ICON_MAP[iconName] || Shield;
}

const POLICY_KEYWORD_META = [
  { match: "umang", icon_name: "infinity", color_gradient: "from-lic-700 to-lic-600" },
  { match: "anand", icon_name: "sun", color_gradient: "from-amber-500 to-gold-400" },
  { match: "labh", icon_name: "trending-up", color_gradient: "from-emerald-600 to-emerald-500" },
  { match: "tech-term", icon_name: "shield", color_gradient: "from-sky-600 to-cyan-500" },
  { match: "techterm", icon_name: "shield", color_gradient: "from-sky-600 to-cyan-500" },
  { match: "utsav", icon_name: "gift", color_gradient: "from-violet-600 to-indigo-500" },
  { match: "amritbaal", icon_name: "baby", color_gradient: "from-pink-500 to-rose-400" },
  { match: "shanti", icon_name: "landmark", color_gradient: "from-teal-600 to-teal-500" },
  { match: "index", icon_name: "chart-candlestick", color_gradient: "from-orange-500 to-amber-400" },
];

export function getPolicyVisualMeta(policy, plans = []) {
  const matched =
    plans.find((p) => p.id === policy?.plan_id) ||
    plans.find(
      (p) =>
        (p.name || "").toLowerCase() ===
        (policy?.plan_name || "").toLowerCase()
    );

  if (matched) {
    return {
      Icon: getPlanIconComponent(matched.icon_name),
      colors: getGradientColors(matched.color_gradient),
    };
  }

  const hay = `${policy?.plan_id || ""} ${policy?.plan_name || ""}`.toLowerCase();
  const fallback = POLICY_KEYWORD_META.find((item) => hay.includes(item.match));
  return {
    Icon: getPlanIconComponent(fallback?.icon_name || "shield"),
    colors: getGradientColors(fallback?.color_gradient),
  };
}

export function getLocalizedDueLabel(dateStr, t) {
  const info = getDueCountdown(dateStr);
  if (info.days === null) return t("no_upcoming_premiums");
  if (info.days === 0) return t("due_today");
  if (info.days === 1) return t("due_in_one");
  if (info.days > 1) return t("due_in_days", { days: info.days });
  const abs = Math.abs(info.days);
  return abs === 1 ? t("overdue_one") : t("overdue_days", { days: abs });
}

export function getInitials(fullName) {
  const words = (fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "MY";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}
