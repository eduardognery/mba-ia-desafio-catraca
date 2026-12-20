import js from "@eslint/js";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  {
    files: ["test/**/*.js", "scripts/**/*.mjs"],
    ...js.configs.recommended,
    languageOptions: {
      globals: { process: "readonly", console: "readonly", fetch: "readonly", URL: "readonly", URLSearchParams: "readonly", setTimeout: "readonly", clearTimeout: "readonly", Buffer: "readonly", AbortController: "readonly", FormData: "readonly" },
    },
    rules: { "no-useless-assignment": "off", "no-useless-escape": "off" },
  },
];
