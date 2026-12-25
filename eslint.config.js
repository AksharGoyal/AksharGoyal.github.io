import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  { files: ["js/**"], languageOptions: { globals: globals.browser } },
  {
    // Playwright scripts also contain functions that run inside the page
    files: ["scripts/**"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
