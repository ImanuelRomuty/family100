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
        sans: ["IBM Plex Sans", "system-ui", "sans-serif"],
        display: ["IBM Plex Sans Condensed", "IBM Plex Sans", "system-ui", "sans-serif"],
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
        ink: {
          950: "#07080c",
          900: "#0c0e14",
          800: "#12141c",
          700: "#1a1d28",
          600: "#2a2e3a",
        },
        paper: {
          DEFAULT: "#f3f0e8",
          muted: "#b0aa9e",
        },
        signal: {
          DEFAULT: "#e8b423",
          foreground: "#07080c",
        },
        teamA: {
          DEFAULT: "#5ee0d0",
          foreground: "#07080c",
        },
        teamB: {
          DEFAULT: "#f0c14a",
          foreground: "#07080c",
        },
        strike: {
          DEFAULT: "#ff4d4d",
        },
        // Legacy aliases remapped to the cinematic stage palette.
        navy: {
          950: "#07080c",
          900: "#0c0e14",
          800: "#12141c",
          700: "#1a1d28",
          600: "#2a2e3a",
        },
        gold: {
          50: "#fff6d8",
          100: "#f8e7a8",
          200: "#f0c14a",
          300: "#e8b423",
          400: "#e8b423",
          500: "#c49216",
          600: "#9a7210",
          700: "#74540c",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        glow: "none",
        "glow-gold": "none",
        panel: "none",
      },
      backgroundImage: {
        "stage-radial": "none",
      },
      keyframes: {
        "strike-in": {
          "0%": { opacity: "0", transform: "scale(1.6)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "shake-x": {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-4px)" },
          "40%, 80%": { transform: "translateX(4px)" },
        },
      },
      animation: {
        "strike-in": "strike-in 0.28s ease-out both",
        "shake-x": "shake-x 0.32s ease-in-out",
      },
    },
  },
  plugins: [animate],
};

export default config;
