import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  "#eef6ff",
          100: "#d9eaff",
          500: "#3a7bff",
          600: "#1d5cf2",
          700: "#1a4cc7",
          900: "#0f2a78",
        },
        // Navy text scale for the Frosted Aurora theme (all pass 4.5:1 on glass at 500+).
        ink: {
          400: "#7a88a6",
          500: "#4a5b7d",
          600: "#3b4d70",
          700: "#21407a",
          900: "#0b1d40",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
