export default [
  {
    files: ["src/**/*.js"],
    languageOptions: {
      sourceType: "script",
      globals: { document: "readonly", HTMLImageElement: "readonly", Element: "readonly", window: "readonly", ResizeObserver: "readonly",
        requestAnimationFrame: "readonly", cancelAnimationFrame: "readonly",
        Path2D: "readonly", matchMedia: "readonly" },
    },
    rules: { "no-undef": "error", "no-unused-vars": ["error", { "vars": "local" }] },
  },
  {
    rules: { "no-constant-condition": "error", "no-unreachable": "error", "no-redeclare": "error", "no-dupe-keys": "error" },
  },
];
