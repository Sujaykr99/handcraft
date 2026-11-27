import next from "@next/eslint-plugin-next";
export default [
  { ignores: [".next/**","out/**","build/**","node_modules/**"] },
  { files: ["**/*.{js,jsx,mjs}"], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { "@next/next": next }, rules: {
      "no-unreachable": "error", "no-dupe-keys": "error",
      "@next/next/no-sync-scripts": "error", "@next/next/no-assign-module-variable": "error"
    } }
];
