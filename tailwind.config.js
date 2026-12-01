/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.js", "./src/**/*.{js,jsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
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
      },
      fontFamily: {
        sans: ["Mukta_400Regular", "system-ui", "sans-serif"],
        mukta: ["Mukta_400Regular"],
        "mukta-medium": ["Mukta_500Medium"],
        "mukta-semibold": ["Mukta_600SemiBold"],
        "mukta-bold": ["Mukta_700Bold"],
        "mukta-extrabold": ["Mukta_800ExtraBold"],
      },
    },
  },
  plugins: [],
};
