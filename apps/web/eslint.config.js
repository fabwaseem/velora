import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Canonical Next.js 16 flat config. (The create-turbo shared config in
// packages/eslint-config parses TS with Babel and reports hundreds of
// false `no-undef` errors on real TypeScript, so the app uses the
// first-party Next config instead.)
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);
