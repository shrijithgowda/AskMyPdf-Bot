/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["DM Sans", "sans-serif"],
        mono: ["Space Mono", "monospace"],
        display: ["Syne", "sans-serif"],
      },
      colors: {
        background: "#020617",   // slate-950
        surface: "#0f172a",      // slate-900
        border: "#334155",       // slate-700
        primary: "#6366f1",      // indigo-500
        "primary-dark": "#4f46e5",
        accent: "#34d399",       // emerald-400
        danger: "#fb7185",       // rose-400
        muted: "#94a3b8",        // slate-400
      },
      animation: {
        "bounce-dot": "bounce 1s infinite",
        "fade-in": "fadeIn 0.3s ease-out",
        "slide-up": "slideUp 0.4s ease-out",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      backgroundImage: {
        "dot-pattern":
          "radial-gradient(circle, #334155 1px, transparent 1px)",
        "glow-indigo":
          "radial-gradient(ellipse at center, rgba(99,102,241,0.15) 0%, transparent 70%)",
      },
      backgroundSize: {
        "dot-sm": "20px 20px",
      },
      boxShadow: {
        "glow-sm": "0 0 12px rgba(99,102,241,0.35)",
        "glow-md": "0 0 24px rgba(99,102,241,0.4)",
        "glow-accent": "0 0 12px rgba(52,211,153,0.35)",
      },
    },
  },
  plugins: [],
};
