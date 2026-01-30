import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  // Global ignores (applies before any extended configs)
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/out/**",
      "**/build/**",
      "**/dist/**",
      // Generated code
      "**/prisma/generated/**",
      "**/prisma/client/**",
      "**/src/generated/**",
      "**/*.generated.*",
      // Type declaration files often contain unavoidable 'any'
      "**/*.d.ts",
      // wasm/js artifacts
      "**/wasm.js"
    ]
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    plugins: {
      'unused-imports': (await import('eslint-plugin-unused-imports')).default,
    },
    rules: {
      // Keep ignores for generated files above, but enforce normal standards for source.
      "@typescript-eslint/no-empty-object-type": "warn",
      "@typescript-eslint/no-explicit-any": "warn",

      // Let eslint-plugin-unused-imports handle unused imports (autofixable)
      "unused-imports/no-unused-imports": "error",

      // Auto-fix unused vars as well (prevents thousands of warnings)
      "@typescript-eslint/no-unused-vars": "off",
      "unused-imports/no-unused-vars": ["warn", {
        "vars": "all",
        "varsIgnorePattern": "ExtArgs|^_",
        "args": "after-used",
        "argsIgnorePattern": "^_",
        "ignoreRestSiblings": true
      }],

      // Standard React hooks rule
      "react-hooks/exhaustive-deps": "warn",

      // Disable overly opinionated rules that are not common standards
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
      "react-hooks/immutability": "off",
      "react-hooks/error-boundaries": "off"
    }
  }
];

export default eslintConfig;
