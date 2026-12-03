// DOM side: Pointer Events, keyboard and wheel on one element, routed through the action map to handlers.
import { type Bindings, indexBindings, keyCodes, type Trigger } from './bindings.ts';
import {
  createRecognizer,
  type Device,
  GESTURE_DEFAULTS,
  type Gesture,
  type GestureOptions,
  newGesture,
} from './gestures.ts';

export interface InputOptions extends Partial<GestureOptions> {
  /** Called when the user switches between mouse and touch / pen (for UI hints). */
  onDevice?: (touch: boolean) => void;
}

export interface PointerState {
  /** Last mouse position in CSS px; games may also write it (e.g. a touch-placed cursor). */
  x: number;
  y: number;
  /** Mouse is inside the window (edge panning). */
  inside: boolean;
  /** Last input came from touch or pen. */
  touch: boolean;
}

export type Handlers<A extends string> = Partial<Record<A, (g: Gesture) => void>>;

export interface Input<A extends string> {
  readonly pointer: PointerState;
  /** Any key bound to `action` is down. */
  held(action: A): boolean;
  /** Add or replace action handlers (actions without a handler do nothing). */
  on(handlers: Handlers<A>): void;
  destroy(): void;
}

// PointerEvent.button -> bit in PointerEvent.buttons (left, middle, right)
const BUTTON_BIT = [1, 4, 2];
const MOUSE_ID = (button: number): number => -1 - button;
const WHEEL_LINE = 40;
const WHEEL_PAGE = 800;

const isEditable = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function createInput<const B extends Bindings>(
  el: HTMLElement,
  bindings: B,
  opts: InputOptions = {},
): Input<keyof B & string> {
  const gopts: GestureOptions = { ...GESTURE_DEFAULTS, ...opts };
  const byTrigger = indexBindings(bindings);
  const codes = keyCodes(bindings);
  const hs: Record<string, ((g: Gesture) => void) | undefined> = {};
  const dispatch = (g: Gesture): void => {
    for (const a of byTrigger.get(g.trigger as Trigger) ?? []) hs[a]?.(g);
  };
  const rec = createRecognizer(dispatch, gopts);
  const pointer: PointerState = {
    x: innerWidth / 2,
    y: innerHeight / 2,
    inside: false,
    touch: matchMedia('(pointer: coarse)').matches,
  };
  const keysDown = new Set<string>();
  const kg = newGesture();
  const ac = new AbortController();
  const on = { signal: ac.signal };
  const active = { passive: false, signal: ac.signal };
  let lpTimer = 0;

  const device = (e: PointerEvent): Device => (e.pointerType === 'mouse' ? 'mouse' : 'touch');
  function setTouch(touch: boolean): void {
    if (pointer.touch === touch) return;
    pointer.touch = touch;
    opts.onDevice?.(touch);
  }

  el.style.touchAction = 'none';
  el.addEventListener(
    'pointerdown',
    (e) => {
      const d = device(e);
      setTouch(d === 'touch');
      el.setPointerCapture(e.pointerId);
      const id = d === 'mouse' ? MOUSE_ID(e.button) : e.pointerId;
      if (d === 'mouse') {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
      } else {
        clearTimeout(lpTimer);
        lpTimer = window.setTimeout(() => rec.tick(performance.now()), gopts.longPressMs + 1);
      }
      rec.down(id, d, e.button, e.clientX, e.clientY, e.timeStamp, e.shiftKey);
    },
    on,
  );
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse') {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.inside = true;
        if (e.movementX ** 2 + e.movementY ** 2 > 4) setTouch(false);
        if (e.button >= 0 && rec.active) chord(e);
        for (let b = 0; b < 3; b++) rec.move(MOUSE_ID(b), e.clientX, e.clientY, e.shiftKey);
      } else rec.move(e.pointerId, e.clientX, e.clientY, e.shiftKey);
    },
    on,
  );
  // a second mouse button pressed or released while another is held arrives as pointermove
  function chord(e: PointerEvent): void {
    const pressed = (e.buttons & (BUTTON_BIT[e.button] ?? 0)) !== 0;
    if (pressed) rec.down(MOUSE_ID(e.button), 'mouse', e.button, e.clientX, e.clientY, e.timeStamp, e.shiftKey);
    else rec.up(MOUSE_ID(e.button), e.clientX, e.clientY, e.shiftKey);
  }
  addEventListener(
    'pointerup',
    (e) => {
      const id = e.pointerType === 'mouse' ? MOUSE_ID(e.button) : e.pointerId;
      rec.up(id, e.clientX, e.clientY, e.shiftKey);
    },
    on,
  );
  addEventListener(
    'pointercancel',
    (e) => rec.cancel(e.pointerType === 'mouse' ? MOUSE_ID(e.button) : e.pointerId),
    on,
  );
  addEventListener(
    'pointerout',
    (e) => {
      if (e.pointerType === 'mouse' && !e.relatedTarget) pointer.inside = false;
    },
    on,
  );
  el.addEventListener('contextmenu', (e) => e.preventDefault(), on);
  // middle-button autoscroll is a default action of the compatibility mousedown, not of pointerdown
  el.addEventListener('mousedown', (e) => e.button === 1 && e.preventDefault(), on);

  if (byTrigger.has('wheel')) {
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const unit = e.deltaMode === 1 ? WHEEL_LINE : e.deltaMode === 2 ? WHEEL_PAGE : 1;
        fireKeyLike('wheel', e.deltaY * unit, e.shiftKey);
      },
      active,
    );
  }

  function fireKeyLike(trigger: Gesture['trigger'], wheel: number, shift: boolean): boolean {
    const actions = byTrigger.get(trigger as Trigger);
    if (!actions) return false;
    Object.assign(kg, { trigger, phase: 'once', wheel, shift, afterPinch: false });
    kg.x = kg.px = kg.x0 = pointer.x;
    kg.y = kg.py = kg.y0 = pointer.y;
    let handled = false;
    for (const a of actions) {
      const h = hs[a];
      if (!h) continue;
      h(kg);
      handled = true;
    }
    return handled;
  }

  if (codes.size) {
    addEventListener(
      'keydown',
      (e) => {
        if (isEditable(e.target)) return;
        keysDown.add(e.code);
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        if (fireKeyLike(`key:${e.code}`, 0, e.shiftKey)) e.preventDefault();
      },
      on,
    );
    addEventListener('keyup', (e) => keysDown.delete(e.code), on);
  }
  addEventListener(
    'blur',
    () => {
      keysDown.clear();
      for (let b = 0; b < 3; b++) rec.cancel(MOUSE_ID(b));
    },
    on,
  );

  return {
    pointer,
    held(action) {
      for (const c of codes.get(action) ?? []) if (keysDown.has(c)) return true;
      return false;
    },
    on(handlers) {
      Object.assign(hs, handlers);
    },
    destroy() {
      clearTimeout(lpTimer);
      ac.abort();
    },
  };
}
