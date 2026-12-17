import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: { "2xl": "1440px" },
    },
    extend: {
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"],
        display: ["Outfit Variable", "Outfit", "system-ui", "sans-serif"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        navy: {
          950: "#030817",
          900: "#050d24",
          800: "#081633",
          700: "#0c2147",
          600: "#12305f",
        },
        gold: {
          50: "#fffaeb",
          100: "#fff1c6",
          200: "#ffe088",
          300: "#ffc94a",
          400: "#ffb11f",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
        },
      },
      boxShadow: {
        glow: "0 0 40px -10px hsl(var(--primary) / 0.55)",
        "glow-gold": "0 0 36px -12px rgba(255, 201, 74, 0.55)",
        panel: "0 24px 70px -32px rgba(3, 8, 23, 0.9)",
      },
      backgroundImage: {
        "stage-radial":
          "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(37, 99, 235, 0.32), transparent 65%), radial-gradient(ellipse 60% 40% at 90% 20%, rgba(245, 158, 11, 0.1), transparent 60%)",
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { opacity: "0.55", transform: "scale(1)" },
          "50%": { opacity: "0.9", transform: "scale(1.03)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translate3d(0, 0, 0)" },
          "50%": { transform: "translate3d(0, -14px, 0)" },
        },
        "strike-in": {
          "0%": { opacity: "0", transform: "scale(2.4) rotate(-12deg)" },
          "70%": { opacity: "1", transform: "scale(0.9) rotate(3deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(0deg)" },
        },
        "shake-x": {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-6px)" },
          "40%, 80%": { transform: "translateX(6px)" },
        },
        "scan-line": {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(600%)" },
        },
      },
      animation: {
        "pulse-glow": "pulse-glow 5s ease-in-out infinite",
        shimmer: "shimmer 2.5s linear infinite",
        "float-slow": "float-slow 7s ease-in-out infinite",
        "strike-in": "strike-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both",
        "shake-x": "shake-x 0.4s ease-in-out",
        "scan-line": "scan-line 7s linear infinite",
      },
    },
  },
  plugins: [animate],
};

export default config;
