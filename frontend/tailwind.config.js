/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    "../apps/*/src/**/*.{ts,tsx}",
    "../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0B0F14",
        surface: "#141A20",
        elevated: "#1B232B",
        primary: "#007A74",
        accent: "#3DDC97",
        ink: "#E8EDF2",
        secondary: "#94A3B8",
        border: "#26313B",
        success: "#22C55E",
        warning: "#F59E0B",
        error: "#EF4444",
      },
      fontFamily: {
        display: ["Lexend Deca Variable", "Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        heading: ["Lexend Deca Variable", "Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        body: ["Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        sans: ["Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        label: ["Lexend Deca Variable", "Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        caption: ["Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        button: ["Open Sans Variable", "system-ui", "-apple-system", "sans-serif"],
        code: ["Roboto Mono Variable", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
        tech: ["Roboto Mono Variable", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
        mono: ["Roboto Mono Variable", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
