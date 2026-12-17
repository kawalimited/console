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
        obsidian: {
          950: "#050507",
          900: "#09090c",
          850: "#0e0c0f",
          800: "#141013",
        },
        crimson: {
          950: "#1c0508",
          900: "#2b070c",
          800: "#470c15",
          700: "#6b1220",
          neon: "#ff1f3a",
          glow: "#ff3b54",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        "neon-red": "0 0 18px rgba(255, 31, 58, 0.28), inset 0 0 12px rgba(255, 31, 58, 0.08)",
        "neon-soft": "0 0 24px rgba(255, 31, 58, 0.14)",
        "neon-dot": "0 0 10px rgba(255, 31, 58, 0.85)",
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.55", transform: "scale(0.92)" },
        },
        fadeInUp: {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "pulse-glow": "pulseGlow 2.2s ease-in-out infinite",
        "fade-in-up": "fadeInUp 0.18s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
