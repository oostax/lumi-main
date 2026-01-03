import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-empty-object-type": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": ["warn", { 
        "varsIgnorePattern": "ExtArgs|^_", 
        "argsIgnorePattern": "^_",
        "ignoreRestSiblings": true
      }]
    },
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/prisma/generated/**",
      "**/prisma/client/**",
      "**/src/generated/**"
    ]
  }
];

export default eslintConfig;
