# @wc3dev/input

Pointer Events (mouse, touch, pen) + keyboard + wheel, routed through one action map: each action lists its
key, mouse and touch triggers in one place. Pen counts as touch.

- Triggers: `key:<KeyboardEvent.code>`, `key:Ctrl+<code>` (Ctrl or ⌘ held; never `held`), `wheel`,
  `mouse:<left|middle|right>:<press|tap|drag>`, `touch:<press|tap|drag|longpress|doublelongpress|pinch>`. A mouse
  trigger with `Alt+` before the gesture (`mouse:left:Alt+press`) fires instead of the plain one while Alt is held
  (the plain one stays the fallback); `doublelongpress`: a long press that starts within `doubleTapMs` of the previous
  one firing (that one still fires `longpress`). Alt + key fires nothing.
- `createInput(el, bindings, opts?)` → `{ pointer, held(action), on(handlers), rebind(bindings), locked, unlock(),
  destroy() }`; `rebind` re-reads a changed action map (key rebinding), handlers stay.
  `pointer = { x, y, inside, touch }` (last mouse position, writable).
  `opts`: `tapPx`, `longPressMs`, `doubleTapMs`, `onDevice(touch)`, `lock: { cursor, auto() }`: a mouse press on
  `el` locks the pointer when `auto()`; movement drives `cursor` (an element) inside the window, page elements under
  it get forwarded hover / press / click events (other inputs read only those). Esc or `unlock()` lets go.
- `captureKey(take(code))` → cancel: the next key press goes to `take` only (rebinding menus).
- `keyLabel(bindings, action, nth = 0)` → key-cap name of the action's nth key ('' if none), for hotkey hints:
  'KeyR' → 'R', 'Digit3' → '3', 'Escape' → 'Esc', 'Ctrl+Digit1' → 'Ctrl+1'.
- Handler gets one reused `Gesture`: `phase` (`once` | `start` | `move` | `end` for drag / pinch), `x, y`,
  `px, py` (previous point), `x0, y0` (down point), `scale`, `rotate` (pinch increments), `wheel`, `shift`, `alt`,
  `taps` (2 for a double click / tap), `afterPinch`, `stop()` (ignore the rest of this pointer's gesture).
- Press fires on down; then either tap (released within `tapPx`) or drag. Touch long press fires instead of tap.
  Two fingers: pinch (drag of the first finger ends); the finger left over continues as a drag (`afterPinch`).

```ts
import { createInput, type Bindings } from '@wc3dev/input';
const BINDINGS = {
  select: ['mouse:left:tap', 'touch:tap'],
  pan: ['touch:drag', 'mouse:middle:drag'],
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
