import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          50: "#FAF7F2",
          100: "#F4EFE6",
          200: "#EAE1D3",
          300: "#D7C9B5",
        },
        ink: {
          900: "#171615",
          700: "#3A3733",
          500: "#6F6A62",
          300: "#A7A096",
        },
        studio: {
          950: "#121110",
          900: "#1C1A18",
          800: "#282522",
        },
        accent: {
          amber: "#C87D4B",
          sage: "#5E7A6B",
          rose: "#B85D66",
        },
      },
      fontFamily: {
        sans: ["var(--font-noto-sans-kr)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "var(--font-noto-sans-kr)", "ui-monospace", "monospace"],
        hand: ["var(--font-gowun-dodum)", "var(--font-noto-sans-kr)", "sans-serif"],
      },
      boxShadow: {
        receipt: "0 18px 42px -16px rgba(18, 17, 16, 0.35), 0 4px 12px -4px rgba(18, 17, 16, 0.16)",
        holo: "0 20px 50px -12px rgba(168, 130, 255, 0.35), 0 8px 20px -6px rgba(244, 180, 140, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
