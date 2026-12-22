import type { Config } from "tailwindcss";

export default {
  content: ["./client/index.html", "./client/src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        blueprint: {
          bg: "#F6F7FA",
          surface: "#FFFFFF",
          grid: "#E2E8F0",
          navy: "#0F1E3D",
          slate: "#334155",
          muted: "#64748B",
          indigo: "#4338CA",
          "indigo-light": "#EEF2FF",
          border: "#CBD5E1",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
