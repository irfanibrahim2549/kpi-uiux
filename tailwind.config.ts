import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "monospace"],
      },
      colors: {
        canvas: "var(--bg-canvas)",
        sidebar: "var(--bg-sidebar)",
        panel: "var(--bg-panel)",
        card: "var(--bg-card)",
        "card-hover": "var(--bg-card-hover)",
        input: "var(--bg-input)",
        subtle: "var(--bg-subtle)",
        brand: {
          DEFAULT: "var(--bg-brand)",
          hover: "var(--bg-brand-hover)",
          soft: "var(--bg-brand-soft)",
          text: "var(--text-brand)",
          border: "var(--border-brand)",
        },
        ink: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
          "on-brand": "var(--text-on-brand)",
        },
        line: {
          subtle: "var(--border-subtle)",
          default: "var(--border-default)",
        },
        status: {
          success: "var(--status-success)",
          "success-bg": "var(--status-success-bg)",
          danger: "var(--status-danger)",
          "danger-bg": "var(--status-danger-bg)",
          warning: "var(--status-warning)",
          "warning-bg": "var(--status-warning-bg)",
        },
        aspect: {
          task: "var(--aspect-task)",
          ds: "var(--aspect-ds)",
          usability: "var(--aspect-usability)",
          sop: "var(--aspect-sop)",
          wawasan: "var(--aspect-wawasan)",
          absensi: "var(--aspect-absensi)",
        },
      },
      boxShadow: {
        card: "var(--shadow-card)",
        brand: "var(--shadow-brand)",
        modal: "var(--shadow-modal)",
      },
    },
  },
  plugins: [],
};

export default config;
