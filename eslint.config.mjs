import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "legacy-vanilla/**",
    // Liquid Glass UI 키트는 원본 그대로 유지하므로 ESLint 검사에서 제외합니다.
    "src/components/liquid-glass/**",
  ]),
]);

export default eslintConfig;
