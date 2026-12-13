// Pointer lock with a virtual cursor: the mouse stays in the window (edge panning keeps working) and page elements
// over the game still get hover, press, click and context-menu events, forwarded to where the cursor is drawn.

export interface LockOptions {
  /** Drawn at the virtual cursor while locked (give it `pointer-events: none`); hidden otherwise. */
  cursor: HTMLElement;
  /** Asked on each mouse press on the element while unlocked: true requests the lock (needs that press). */
  auto(): boolean;
  /** Multiplier applied to locked pointer movementX / movementY (default 1). */
  sensitivity?: () => number;
  /** A desktop shell confines the real cursor to the window instead (true: hold, false: let go): no pointer lock
   *  and no drawn cursor, so the cursor stays where it is when the hold ends (an unlock shows it where it locked). */
  confine?: (on: boolean) => void;
  /** While unlocked and this is true the drawn cursor follows the real one (whose image the page hides: a desktop
   *  fullscreen, where the OS cursor image can freeze while the cursor moves). Read on each mouse move and resize. */
  follow?: () => boolean;
}

/** Copies of locked mouse events sent to page elements; inputs other than the lock owner read only these. */
const forwarded = new WeakSet<Event>();
export const isForwarded = (e: Event): boolean => forwarded.has(e);
/** Some element holds the pointer lock (mouse coordinates of trusted events are frozen then). */
export const lockActive = (): boolean => !!globalThis.document?.pointerLockElement;

const MOUSE_TYPES = {
  move: ['pointermove', 'mousemove'],
  down: ['pointerdown', 'mousedown'],
  up: ['pointerup', 'mouseup'],
};
const LEAVE_EVT = {
  button: -1,
  buttons: 0,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  pointerId: 1,
} as PointerEvent;

export class VirtualPointer {
  x = 0;
  y = 0;
  /** Page element under the cursor (null: the locked element), and the one a press went down on. */
  private over: Element | null = null;
  private press: Element | null = null;
  /** The first move after a lock request can carry a jump to where the OS cursor was parked (it can arrive before
   *  pointerlockchange); it is skipped. */
  private fresh = false;
  /** The shell holds the cursor in the window (`confine`). */
  private confined = false;
  /** A range input being dragged with the drawn cursor (a forwarded press cannot drag one natively). */
  private slider: HTMLInputElement | null = null;
  private readonly el: HTMLElement;
  private readonly o: LockOptions;

  constructor(el: HTMLElement, o: LockOptions, signal: AbortSignal) {
    this.el = el;
    this.o = o;
    o.cursor.hidden = true;
    document.addEventListener('pointerlockchange', () => this.changed(), { signal });
    addEventListener('resize', () => this.resized(), { signal });
    addEventListener('pointermove', (e) => this.followTo(e), { signal });
    // the real cursor left the window (another screen): the follower goes with it
    addEventListener('pointerout', (e) => !e.relatedTarget && !this.locked && this.show(false), { signal });
  }

  get locked(): boolean {
    return globalThis.document?.pointerLockElement === this.el;
  }

  /** Locks at (x, y) if `auto()` allows (or has the shell confine the cursor); call from a mouse press on the
   *  element. */
  request(x: number, y: number): void {
    if (this.locked || this.confined || !this.o.auto()) return;
    if (this.o.confine) {
      this.confined = true;
      this.o.confine(true);
      return;
    }
    this.x = x;
    this.y = y;
    this.fresh = true;
    this.el.requestPointerLock().catch(() => {});
  }

  release(): void {
    if (this.confined) {
      this.confined = false;
      this.o.confine?.(false);
    }
    if (this.locked) document.exitPointerLock();
  }

  /** Moves the cursor by a locked mousemove's movement, kept inside the window. */
  moveBy(dx: number, dy: number): void {
    if (this.fresh) {
      this.fresh = false;
      return;
    }
    const s = this.o.sensitivity?.() ?? 1;
    this.x = Math.min(Math.max(this.x + dx * s, 0), innerWidth - 1);
    this.y = Math.min(Math.max(this.y + dy * s, 0), innerHeight - 1);
    this.draw();
  }

  /** The page element under the cursor, or null when that is the locked element (the game itself). */
  hud(): Element | null {
    const t = document.elementFromPoint(this.x, this.y);
    return t && !this.el.contains(t) ? t : null;
  }

  /** Hover changes and the move go to the element under the cursor (or the one pressed). */
  forwardMove(e: PointerEvent): void {
    const t = this.hud();
    if (t !== this.over) this.hover(this.over, t, e);
    this.over = t;
    const to = this.press?.isConnected ? this.press : t;
    if (to) this.send(to, MOUSE_TYPES.move, e);
    if (this.slider) this.slide(this.slider, 'input');
  }

  /** A press on a page element: forwarded, true. A press on the game: false (the input handles it). */
  forwardDown(e: PointerEvent): boolean {
    const t = this.hud();
    if (!t) return false;
    this.press = ('closest' in t ? t.closest('button, a') : null) ?? t;
    this.send(t, MOUSE_TYPES.down, e);
    this.grabField(t);
    return true;
  }

  /**
   * Release of a forwarded press: pointerup goes to the pressed element (like pointer capture), click when still on it.
   */
  forwardUp(e: PointerEvent): boolean {
    const p = this.press;
    if (!p) return false;
    this.press = null;
    if (this.slider) this.slide(this.slider, 'change');
    this.slider = null;
    const t = this.hud() ?? this.el;
    this.send(p.isConnected ? p : t, MOUSE_TYPES.up, e);
    if (p === t || p.contains(t)) this.send(p, [e.button === 2 ? 'contextmenu' : 'click'], e);
    return true;
  }

  /** A forwarded press on a field: text fields take focus, a range input follows the cursor until release. */
  private grabField(t: Element): void {
    const f = ('closest' in t ? t.closest('input, textarea, select') : null) as HTMLInputElement | null;
    if (!f || f.disabled) return;
    if (f.type !== 'range') return void f.focus();
    this.slider = f;
    this.slide(f, 'input');
  }

  /** Sets a range input from the cursor's x (the browser snaps it to step) and tells its listeners. */
  private slide(f: HTMLInputElement, type: 'input' | 'change'): void {
    const r = f.getBoundingClientRect();
    const k = r.width > 0 ? Math.min(Math.max((this.x - r.left) / r.width, 0), 1) : 0;
    const lo = Number(f.min || 0);
    const before = f.value;
    f.value = String(lo + k * (Number(f.max || 100) - lo));
    if (type === 'change' || f.value !== before) f.dispatchEvent(new Event(type, { bubbles: true }));
  }

  /** Unlocked: the drawn cursor is shown at the real one while follow() is true. */
  private followTo(e: PointerEvent): void {
    if (this.locked || isForwarded(e) || e.pointerType !== 'mouse') return;
    const on = this.o.follow?.() ?? false;
    this.show(on);
    if (!on) return;
    this.x = e.clientX;
    this.y = e.clientY;
    this.draw();
  }

  private show(on: boolean): void {
    if (this.o.cursor.hidden === on) this.o.cursor.hidden = !on;
  }

  /** The window changed size (fullscreen on or off): the shell's hold is set again for the new client area, and the
   *  drawn cursor is kept inside the window (a follower that should not follow any more is hidden). */
  private resized(): void {
    if (this.confined) this.o.confine?.(true);
    if (!this.locked) {
      if (!this.o.follow?.()) this.show(false);
      return;
    }
    this.x = Math.min(this.x, innerWidth - 1);
    this.y = Math.min(this.y, innerHeight - 1);
    this.o.cursor.hidden = false;
    this.draw();
  }

  private hover(from: Element | null, to: Element | null, e: PointerEvent): void {
    const chain = (n: Element | null): Element[] => {
      const out: Element[] = [];
      for (let a = n; a; a = a.parentElement) out.push(a);
      return out;
    };
    const left = chain(from);
    const entered = chain(to);
    if (from) this.send(from, ['pointerout', 'mouseout'], e);
    for (const a of left) if (!entered.includes(a)) this.send(a, ['pointerleave', 'mouseleave'], e, false);
    if (to) this.send(to, ['pointerover', 'mouseover'], e);
    for (const a of entered.toReversed()) if (!left.includes(a)) this.send(a, ['pointerenter', 'mouseenter'], e, false);
  }

  private send(t: Element, types: readonly string[], e: PointerEvent, bubbles = true): void {
    for (const type of types) {
      const init = {
        bubbles,
        cancelable: true,
        composed: true,
        clientX: this.x,
        clientY: this.y,
        button: e.button,
        buttons: e.buttons,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
      };
      const f = type.startsWith('pointer')
        ? new PointerEvent(type, { ...init, pointerId: e.pointerId, pointerType: 'mouse', isPrimary: true })
        : new MouseEvent(type, init);
      forwarded.add(f);
      t.dispatchEvent(f);
    }
  }

  private changed(): void {
    const on = this.locked;
    this.o.cursor.hidden = !on;
    if (on) this.draw();
    else {
      const prev = this.over;
      const pressed = this.press;
      this.over = this.press = this.slider = null;
      if (pressed?.isConnected) this.send(pressed, ['pointercancel'], LEAVE_EVT);
      if (prev) this.hover(prev, null, LEAVE_EVT);
    }
  }

  private draw(): void {
    this.o.cursor.style.transform = `translate(${this.x}px, ${this.y}px)`;
  }
}
