// DOM side: Pointer Events, keyboard and wheel on one element, routed through the action map to handlers.
import { type Bindings, indexBindings, type KeySlots, keyCodes, keySlots } from './bindings.ts';
import { createRecognizer } from './gestures.ts';
import { isForwarded, type LockOptions, lockActive, VirtualPointer } from './pointer-lock.ts';
import {
  type Device,
  GESTURE_DEFAULTS,
  type Gesture,
  type GestureOptions,
  newGesture,
  type Recognizer,
  type Trigger,
} from './triggers.ts';

export interface InputOptions extends Partial<GestureOptions> {
  /** Called when the user switches between mouse and touch / pen (for UI hints). */
  onDevice?: (touch: boolean) => void;
  /** Keep the mouse in the window with pointer lock and a drawn cursor (pointer-lock.ts). */
  lock?: LockOptions;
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
  /** Re-reads the action map after its triggers changed (player key rebinding); handlers stay. Keys held now are
   *  released, so a key that moved to another action does not stay held. */
  rebind(bindings: Bindings): void;
  /** The pointer is locked to this input's element (opts.lock); unlock() lets it go (menus, sliders). */
  readonly locked: boolean;
  unlock(): void;
  destroy(): void;
}

// PointerEvent.button -> bit in PointerEvent.buttons (left, middle, right)
const BUTTON_BIT = [1, 4, 2];
const MOUSE_ID = (button: number): number => -1 - button;
const WHEEL_LINE = 40;
const WHEEL_PAGE = 800;

const isEditable = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** `mouse:left:press` -> `mouse:left:Alt+press` (a trigger without a third part stays as it is). */
const altTrigger = (t: Trigger): Trigger => t.replace(/^(mouse:\w+:)/, '$1Alt+') as Trigger;

const device = (e: PointerEvent): Device => (e.pointerType === 'mouse' ? 'mouse' : 'touch');
const pointerKey = (e: PointerEvent): number => (e.pointerType === 'mouse' ? MOUSE_ID(e.button) : e.pointerId);

class DomInput<A extends string> implements Input<A> {
  readonly pointer: PointerState = {
    x: innerWidth / 2,
    y: innerHeight / 2,
    inside: false,
    touch: matchMedia('(pointer: coarse)').matches,
  };
  private readonly gopts: GestureOptions;
  private byTrigger: ReturnType<typeof indexBindings>;
  private keys: KeySlots;
  private readonly hs: Record<string, ((g: Gesture) => void) | undefined> = {};
  private readonly rec: Recognizer;
  private readonly kg = newGesture();
  private readonly ac = new AbortController();
  private lpTimer = 0;
  private readonly vp: VirtualPointer | null;
  /** Point of the event being handled (the virtual cursor while locked). */
  private ex = 0;
  private ey = 0;

  private readonly el: HTMLElement;
  private readonly opts: InputOptions;

  constructor(el: HTMLElement, bindings: Bindings, opts: InputOptions) {
    this.el = el;
    this.opts = opts;
    this.gopts = { ...GESTURE_DEFAULTS, ...opts };
    this.byTrigger = indexBindings(bindings);
    this.keys = keySlots(keyCodes(bindings));
    this.rec = createRecognizer((g) => {
      const alt = g.alt ? this.byTrigger.get(altTrigger(g.trigger)) : undefined;
      for (const a of alt ?? this.byTrigger.get(g.trigger) ?? []) this.hs[a]?.(g);
    }, this.gopts);
    el.style.touchAction = 'none';
    this.vp = opts.lock ? new VirtualPointer(el, opts.lock, this.ac.signal) : null;
    this.bindPointer();
    this.bindKeys();
  }

  held(action: A): boolean {
    const slots = this.keys.byAction.get(action);
    if (!slots) return false;
    for (let i = 0; i < slots.length; i++) if (this.keys.down[slots[i] as number]) return true;
    return false;
  }
  on(handlers: Handlers<A>): void {
    Object.assign(this.hs, handlers);
  }
  rebind(bindings: Bindings): void {
    this.byTrigger = indexBindings(bindings);
    this.keys = keySlots(keyCodes(bindings));
  }
  get locked(): boolean {
    return this.vp?.locked ?? false;
  }
  unlock(): void {
    this.vp?.release();
  }
  destroy(): void {
    this.vp?.release();
    clearTimeout(this.lpTimer);
    this.ac.abort();
  }

  private bindPointer(): void {
    const on = { signal: this.ac.signal };
    const { el, rec } = this;
    el.addEventListener('pointerdown', (e) => this.down(e), on);
    addEventListener('pointermove', (e) => this.move(e), on);
    addEventListener('pointerup', (e) => this.up(e), on);
    addEventListener('pointercancel', (e) => rec.cancel(pointerKey(e)), on);
    addEventListener(
      'pointerout',
      (e) => {
        if (e.pointerType === 'mouse' && !e.relatedTarget) this.pointer.inside = false;
      },
      on,
    );
    addEventListener('contextmenu', (e) => !isEditable(e.target) && e.preventDefault(), on);
    // middle-button autoscroll is a default action of the compatibility mousedown, not of pointerdown
    el.addEventListener('mousedown', (e) => e.button === 1 && e.preventDefault(), on);
    if (!this.byTrigger.has('wheel')) return;
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      if (lockActive() && (!this.vp?.locked || this.vp.hud())) return;
      const unit = e.deltaMode === 1 ? WHEEL_LINE : e.deltaMode === 2 ? WHEEL_PAGE : 1;
      this.fireKeyLike('wheel', e.deltaY * unit, e.shiftKey);
    };
    el.addEventListener('wheel', wheel, { passive: false, signal: this.ac.signal });
  }

  /** Sets the event point (ex, ey); false: ignore the event. While the pointer is locked the owner follows the
   *  virtual cursor and skips forwarded copies, and every other input reads only the forwarded copies. */
  private at(e: PointerEvent): boolean {
    const own = this.vp?.locked ?? false;
    if (e.pointerType === 'mouse' && lockActive() && own === isForwarded(e)) return false;
    const virtual = own && e.pointerType === 'mouse';
    this.ex = virtual ? (this.vp as VirtualPointer).x : e.clientX;
    this.ey = virtual ? (this.vp as VirtualPointer).y : e.clientY;
    return true;
  }

  private down(e: PointerEvent): void {
    if (!this.at(e) || (this.locked && this.vp?.forwardDown(e))) return;
    const d = device(e);
    this.setTouch(d === 'touch');
    // a locked pointer cannot be captured (and needs no capture: every event goes to the locked element)
    if (!lockActive()) this.el.setPointerCapture(e.pointerId);
    if (d === 'mouse' && !lockActive()) this.vp?.request(e.clientX, e.clientY);
    if (d === 'mouse') {
      this.pointer.x = this.ex;
      this.pointer.y = this.ey;
    } else {
      clearTimeout(this.lpTimer);
      this.lpTimer = window.setTimeout(() => this.rec.tick(performance.now()), this.gopts.longPressMs + 1);
    }
    this.rec.down(pointerKey(e), d, e.button, this.ex, this.ey, e.timeStamp, e.shiftKey, e.altKey);
  }

  private move(e: PointerEvent): void {
    const rec = this.rec;
    if (this.locked && e.pointerType === 'mouse' && !isForwarded(e)) {
      (this.vp as VirtualPointer).moveBy(e.movementX, e.movementY);
      this.vp?.forwardMove(e);
    }
    if (!this.at(e)) return;
    if (e.pointerType !== 'mouse') {
      rec.move(e.pointerId, this.ex, this.ey, e.shiftKey, e.altKey);
      return;
    }
    this.pointer.x = this.ex;
    this.pointer.y = this.ey;
    this.pointer.inside = true;
    if (e.movementX ** 2 + e.movementY ** 2 > 4) this.setTouch(false);
    if (e.button >= 0 && rec.active) this.chord(e);
    for (let b = 0; b < 3; b++) rec.move(MOUSE_ID(b), this.ex, this.ey, e.shiftKey, e.altKey);
  }

  private up(e: PointerEvent): void {
    if (!this.at(e) || (this.locked && !isForwarded(e) && this.vp?.forwardUp(e))) return;
    this.rec.up(pointerKey(e), this.ex, this.ey, e.shiftKey, e.altKey);
  }

  /** A second mouse button pressed or released while another is held arrives as pointermove. */
  private chord(e: PointerEvent): void {
    const pressed = (e.buttons & (BUTTON_BIT[e.button] ?? 0)) !== 0;
    const id = MOUSE_ID(e.button);
    if (pressed) this.rec.down(id, 'mouse', e.button, this.ex, this.ey, e.timeStamp, e.shiftKey, e.altKey);
    else this.rec.up(id, this.ex, this.ey, e.shiftKey, e.altKey);
  }

  private setTouch(touch: boolean): void {
    if (this.pointer.touch === touch) return;
    this.pointer.touch = touch;
    this.opts.onDevice?.(touch);
  }

  private bindKeys(): void {
    const on = { signal: this.ac.signal };
    if (this.keys.slot.size) {
      addEventListener('keydown', (e) => this.key(e), on);
      addEventListener('keyup', (e) => this.setKey(e.code, 0), on);
    }
    const blur = (): void => {
      this.keys.down.fill(0);
      for (let b = 0; b < 3; b++) this.rec.cancel(MOUSE_ID(b));
    };
    addEventListener('blur', blur, on);
  }

  private setKey(code: string, v: 0 | 1): void {
    const s = this.keys.slot.get(code);
    if (s !== undefined) this.keys.down[s] = v;
  }

  private key(e: KeyboardEvent): void {
    if (isEditable(e.target)) return;
    this.setKey(e.code, 1);
    if (e.repeat || e.altKey) return;
    // Tab and Enter keep their native job (focus move, button activation) on a focused control.
    if ((e.code === 'Tab' || e.code === 'Enter') && e.target !== this.el && e.target !== document.body) return;
    const trigger: Trigger = e.ctrlKey || e.metaKey ? `key:Ctrl+${e.code}` : `key:${e.code}`;
    if (this.fireKeyLike(trigger, 0, e.shiftKey)) e.preventDefault();
  }

  private fireKeyLike(trigger: Trigger, wheel: number, shift: boolean): boolean {
    const actions = this.byTrigger.get(trigger);
    if (!actions) return false;
    const kg = this.kg;
    Object.assign(kg, { trigger, phase: 'once', wheel, shift, alt: false, afterPinch: false });
    kg.x = kg.px = kg.x0 = this.pointer.x;
    kg.y = kg.py = kg.y0 = this.pointer.y;
    let handled = false;
    for (const a of actions) {
      const h = this.hs[a];
      if (!h) continue;
      h(kg);
      handled = true;
    }
    return handled;
  }
}

/** The next key press goes to `take` (its KeyboardEvent.code) and to no action: key rebinding menus. Listens in
 *  the capture phase on window, so it runs before every input's handlers. Returns a cancel. */
export function captureKey(take: (code: string) => void): () => void {
  const ac = new AbortController();
  const key = (e: KeyboardEvent): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
    ac.abort();
    take(e.code);
  };
  addEventListener('keydown', key, { capture: true, signal: ac.signal });
  return () => ac.abort();
}

/** Key presses `take` returns true for are consumed (default and every input's handlers skipped) until the returned
 *  cancel runs: modal key sets such as replay controls. Capture phase on window. */
export function interceptKeys(take: (e: KeyboardEvent) => boolean): () => void {
  const key = (e: KeyboardEvent): void => {
    if (!take(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  addEventListener('keydown', key, true);
  return () => removeEventListener('keydown', key, true);
}

export function createInput<const B extends Bindings>(
  el: HTMLElement,
  bindings: B,
  opts: InputOptions = {},
): Input<keyof B & string> {
  return new DomInput<keyof B & string>(el, bindings, opts);
}
