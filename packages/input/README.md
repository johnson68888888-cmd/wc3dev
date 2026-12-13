# @wc3dev/input

Mouse Pointer Events + keyboard + wheel through one action map: each action lists its key and mouse triggers in one
place. Desktop only: touch and pen pointers are ignored.

- Triggers: `key:<KeyboardEvent.code>`, `key:Ctrl+<code>` (Ctrl or ⌘ held; never `held`), `wheel`,
  `mouse:<left|middle|right>:[Alt+]<press|tap|drag>` (an `Alt+` trigger replaces the plain one while Alt is held).
  Alt + key fires nothing.
- `createInput(el, bindings, opts?)` → `{ pointer, held(action), on(handlers), rebind(bindings), locked, unlock(),
  destroy() }`; `rebind` re-reads a changed action map (key rebinding), handlers stay.
  `pointer = { x, y, inside }` (last mouse position).
  `opts`: `tapPx`, `doubleTapMs`, `lock: { cursor, auto() }`: a mouse press on `el` locks the pointer when `auto()`;
  movement drives `cursor` (an element) inside the window, page elements under it get forwarded hover / press / click
  events (`isForwarded(e)` marks them). Esc or `unlock()` lets go.
- `captureKey(take(code))` → cancel: next key press goes to `take` only; `interceptKeys(take(event))` → cancel:
  presses `take` returns true for are consumed (replay controls).
- `keyLabel(bindings, action, nth = 0)` → key-cap name of the nth key ('' if none): 'KeyR' → 'R', 'Escape' → 'Esc'.
- Handler gets one reused `Gesture`: `phase` (`once` | `start` | `move` | `end`), `x, y`, `px, py` (previous point),
  `x0, y0` (down point), `wheel`, `shift`, `alt`, `taps` (2: double click), `stop()` (ignore the rest of this
  gesture).
- Press fires on down, then tap (within `tapPx`) or drag.

```ts
import { createInput, type Bindings } from '@wc3dev/input';
const BINDINGS = {
  select: ['mouse:left:tap'],
  pan: ['mouse:middle:drag'],
  zoom: ['wheel'],
  cancel: ['key:Escape', 'mouse:right:press'],
  up: ['key:KeyW', 'key:ArrowUp'],
} as const satisfies Bindings;
const input = createInput(canvas, BINDINGS);
input.on({
  select: (g) => pick(g.x, g.y),
  pan: (g) => drag(g.px, g.py, g.x, g.y),
  zoom: (g) => zoomBy(g.wheel),
});
if (input.held('up')) moveCamera();
```
