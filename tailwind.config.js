/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fraunces"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
      },
      keyframes: {
        angklungShake: {
          "0%, 100%": { transform: "rotate(0deg) translateX(0)" },
          "20%": { transform: "rotate(-2.4deg) translateX(-3px)" },
          "40%": { transform: "rotate(2.2deg) translateX(3px)" },
          "60%": { transform: "rotate(-2deg) translateX(-2.5px)" },
          "80%": { transform: "rotate(1.8deg) translateX(2.5px)" },
        },
        noteFloat: {
          "0%": { transform: "translateY(0) scale(0.8)", opacity: "0" },
          "25%": { opacity: "1" },
          "100%": { transform: "translateY(-22px) scale(1.25)", opacity: "0" },
        },
      },
      animation: {
        "angklung-shake": "angklungShake 150ms ease-in-out infinite",
        "note-float": "noteFloat 700ms ease-out infinite",
      },
    },
  },
  plugins: [],
};
