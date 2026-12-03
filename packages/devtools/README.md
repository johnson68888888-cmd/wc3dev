# @wc3dev/devtools

- Browser: `await devSnap(renderer.domElement, 'name')` saves the canvas to `<repo>/.snaps/name.png` via the dev
  server (`POST /__snap`). Full canvas resolution, works while the browser pane is hidden.
- Node: `import { gameConfig } from '@wc3dev/devtools/vite'`; a game's `vite.config.js` is
  `export default gameConfig(import.meta.dirname)` → single-file build to `<repo>/dist/<game>.html`, dev snapshot endpoint.
