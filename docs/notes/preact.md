# preact notes (Preact 11 + @preact/signals 2)

- JSX: root tsconfig sets `"jsx": "react-jsx", "jsxImportSource": "preact"`; Vite (oxc) reads it, no plugin needed.
- Files with JSX are `.tsx`. Mount with `render(<App />, root)` from `preact`.
- State: module-level `signal()`s; components that read `.value` re-render on change. Write signals from the
  frame loop only when the value changed (signals dedupe equal primitives anyway).
- `<dialog open={cond}>` works as a non-modal overlay; e2e selects by id (`#start`, `#unsupported`).
