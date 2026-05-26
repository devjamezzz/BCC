import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Primary — safety orange (high-vis vest)
        safety: {
          50: "#fff4ec",
          100: "#ffe5d2",
          200: "#ffc7a0",
          300: "#ffa367",
          400: "#ff7e35",
          500: "#f25d0c",
          600: "#d24705",
          700: "#a93607",
          800: "#852c0c",
          900: "#6c260e",
        },
        // Neutrals — cool industrial greys
        steel: {
          50: "#f4f6f8",
          100: "#e6ebef",
          200: "#cbd5dd",
          300: "#a5b4c0",
          400: "#7d8fa0",
          500: "#5d7185",
          600: "#475a6c",
          700: "#3a4956",
          800: "#2c3742",
          900: "#1c242c",
          950: "#0e1318",
        },
        // Caution yellow accent
        caution: {
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
        },
      },
      fontFamily: {
        sans: [
          "'IBM Plex Sans Thai Looped'",
          "'IBM Plex Sans Thai'",
          "'Noto Sans Thai'",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        display: [
          "'IBM Plex Sans Thai Looped'",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        soft: "0 1px 2px 0 rgb(14 19 24 / 0.04), 0 1px 3px rgb(14 19 24 / 0.06)",
        lift: "0 4px 12px rgb(14 19 24 / 0.06), 0 2px 4px rgb(14 19 24 / 0.04)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 320ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
