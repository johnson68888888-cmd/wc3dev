# preact notes (Preact 11 + @preact/signals 2)

- JSX: root tsconfig sets `"jsx": "react-jsx", "jsxImportSource": "preact"`; Vite (oxc) reads it, no plugin needed.
- Files with JSX are `.tsx`. Mount with `render(<App />, root)` from `preact`.
- State: module-level `signal()`s; components that read `.value` re-render on change. Write signals from the
  frame loop only when the value changed (signals dedupe equal primitives anyway).
- `<dialog open={cond}>` works as a non-modal overlay; e2e selects by id (`#start`).
- Live game objects (mutable, not signals): components read a shared `tick` signal and re-render when the game bumps
  it (bastion3d: every 0.15 s only when `hud/signature.ts`'s hash of what the HUD reads changed, and after UI actions;
  a new HUD read of game objects must be added there). Per-frame data (placement tooltip, confirm bar) is compared to
  the last shown value first, so a new signal value (and object) is made only on change.
- A signal passed as a JSX child (`{score}`, not `{score.value}`) binds to its text node: no component re-render.
  Derive coarser values with `computed` (`Math.ceil(time.value)`) so per-frame inputs update the DOM only on change.
- Never mount one VNode object in two places: keep reusable markup as functions (`() => <path …/>`), not constants.
- `aria-pressed`: pass `'true'` / `'false'` strings so CSS `[aria-pressed="true"]` and screen readers see both states.
- Style objects take strings: Preact 11 no longer appends `px` to numbers (`left: 10` is ignored). Write the unit
  (`` left: `${x}px` ``); the bastion3d e2e checks the dragged box's real size.
