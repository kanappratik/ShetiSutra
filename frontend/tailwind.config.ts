import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        leaf: {
          50: "#f1f8e9",
          100: "#dcedc8",
          600: "#2e7d32",
          700: "#1b5e20",
          900: "#0d3b12",
        },
        harvest: {
          100: "#fef3c7",
          500: "#f59e0b",
          600: "#d97706",
        },
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        softFloat: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-3px)" },
        },
      },
      animation: {
        "fade-up": "fadeUp 0.35s ease-out both",
        "soft-float": "softFloat 3.5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
