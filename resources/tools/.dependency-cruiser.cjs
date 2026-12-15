// Architecture rules for the viewer modules (source/frontend/js).
//
// The layers are described in documentation/docs/frontend/architecture.qmd.
// Run with `pnpm run architecture` or `make architecture`.
const layers = {
  foundation:
    "state|config|utils|shaders|three-addons|demo|timing|components|files|motion|language|sound|tours",
  scene:
    "laser|phonon|trap|horizontal|measurement|selection|environment|phase",
  data: "data|host|settings",
  interface: "controls|panels|timeline|viewpanel|camerapad|inspect|lesson",
};

const names = (layer) =>
  `^source/frontend/js/(${layers[layer]})\\.js$`;

module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "The Qollab bundler orders modules by their imports; a cycle breaks it.",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
      severity: "error",
      comment: "Every viewer module must be reachable from main.js.",
      from: { orphan: true, pathNot: ["^source/frontend/js/main\\.js$"] },
      to: {},
    },
    {
      name: "foundation-does-not-import-higher-layers",
      severity: "error",
      comment:
        "Foundation modules hold constants, state and helpers; they must stay usable by every layer.",
      from: { path: names("foundation") },
      to: { path: "^source/frontend/js/", pathNot: names("foundation") },
    },
    {
      name: "scene-does-not-import-interface",
      severity: "error",
      comment:
        "Scene modules build and animate three.js objects; UI modules drive them, not the reverse.",
      from: { path: names("scene") },
      to: { path: "^source/frontend/js/", path: names("interface") },
    },
    {
      name: "interface-does-not-import-entry",
      severity: "error",
      comment: "main.js wires the modules together; no module imports main.js.",
      from: { path: names("interface") },
      to: { path: "^source/frontend/js/main\\.js$" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "node_modules" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { mainFields: ["module", "main"] },
  },
};
