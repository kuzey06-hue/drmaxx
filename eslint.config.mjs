import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
export default defineConfig([
  ...nextVitals,
  // Existing app hydrates browser storage and fetches in effects. Keep this compiler
  // performance recommendation visible without requiring unrelated UI refactors.
  { rules: { "react-hooks/set-state-in-effect": "warn" } },
  globalIgnores([".next/**", "node-paytr-master/**", "next-env.d.ts"]),
]);
