import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/modules/*/internal/*"],
              message: "Import another product module through its public server.ts or browser.ts entry point."
            }
          ]
        }
      ]
    }
  },
  globalIgnores([".next/**", "coverage/**", "playwright-report/**", "src/generated/**"])
]);

