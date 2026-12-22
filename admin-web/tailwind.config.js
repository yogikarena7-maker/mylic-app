/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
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
          600: "#cf8f14",
        },
      },
    },
  },
  plugins: [],
};
