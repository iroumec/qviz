import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    files: ["source/frontend/js/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "eqeqeq": "error",
      "no-var": "error",
      complexity: ["error", 10],
      "max-depth": ["error", 4],
      "max-statements": ["error", 40],
      "max-lines-per-function": ["error", 80],
    },
  },
];
