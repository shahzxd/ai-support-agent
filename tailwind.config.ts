import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#15212C",
        mist: "#ECEFF2",
        rule: "#C9D1D9",
        signal: "#1F4FD8",
        urgent: "#C8341E",
        high: "#D27A1C",
        medium: "#7C8A99",
        low: "#5E8C7B",
      },
    },
  },
  plugins: [],
};

export default config;
