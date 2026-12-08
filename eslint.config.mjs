import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const eslintConfig = [...nextCoreWebVitals, ...nextTypescript, {
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    "react-hooks/exhaustive-deps": "warn",
    "prefer-const": "warn",
    "no-console": ["warn", { allow: ["warn", "error"] }],
  },
}, {
  ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "android/**", "next-env.d.ts", "examples/**", "skills"]
}];

export default eslintConfig;
