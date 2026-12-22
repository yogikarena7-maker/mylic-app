// Visual tokens preserved from DESIGN.html
export const COLORS = {
  lic: {
    50: "#eff1fa",
    100: "#dde1f3",
    600: "#3d4a9a",
    700: "#323e86",
    800: "#272f6b",
    900: "#1b2150",
  },
  gold: {
    300: "#f4cb7c",
    400: "#eaa72c",
    500: "#cf8f14",
  },
  canvas: "#f6f8fc",
  surface: "#ffffff",
  textPrimary: "#0f172a",
  textSecondary: "#64748b",
};

export const HERO_GRADIENT = ["#272f6b", "#323e86", "#3d4a9a"];
export const INSIGHT_GRADIENT = ["#1b2150", "#323e86"];
export const MITRA_HEADER_GRADIENT = ["#1b2150", "#272f6b"];
export const HERITAGE_GRADIENT = ["#fffbeb", "#ffffff"];
export const AMBER_CARD_GRADIENT = ["#fffbeb", "#ffffff"];
export const GOLD_STRIP_GRADIENT = [
  "#eaa72c",
  "#f6dca0",
  "rgba(246, 220, 160, 0)",
];

// Maps Tailwind gradient tokens from public.plans.color_gradient to RN LinearGradient hex pairs
export const PLAN_GRADIENTS = {
  "from-lic-700 to-lic-600": ["#323e86", "#3d4a9a"],
  "from-amber-500 to-gold-400": ["#f59e0b", "#eaa72c"],
  "from-emerald-600 to-emerald-500": ["#059669", "#10b981"],
  "from-sky-600 to-cyan-500": ["#0284c7", "#06b6d4"],
  "from-violet-600 to-indigo-500": ["#7c3aed", "#6366f1"],
  "from-pink-500 to-rose-400": ["#ec4899", "#fb7185"],
  "from-teal-600 to-teal-500": ["#0d9488", "#14b8a6"],
  "from-orange-500 to-amber-400": ["#f97316", "#fbbf24"],
};
