import nextConfig from "eslint-config-next";
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/docs/dist/**",
      "**/run-code-venv/**",
      "**/.astro/**",
      "**/dist/**",
    ],
  },
  ...nextConfig,
  ...coreWebVitals,
  ...typescript,
];
export default config;
