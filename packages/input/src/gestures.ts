// Pure gesture recognizer: pointer samples in, triggers (press / tap / drag / longpress / pinch) out. No DOM.
import { angDiff, hypot } from '@wc3dev/core';

export type Device = 'mouse' | 'touch';
type MouseButton = 'left' | 'middle' | 'right';
type MouseTrigger = `mouse:${MouseButton}:${'press' | 'tap' | 'drag'}`;
type TouchTrigger = `touch:${'press' | 'tap' | 'drag' | 'longpress' | 'pinch'}`;
export type GestureTrigger = MouseTrigger | TouchTrigger;
export type KeyTrigger = `key:${string}`;
/** Anything an action can be bound to: a pointer gesture, a key or the wheel. */
export type Trigger = GestureTrigger | KeyTrigger | 'wheel';
export type Phase = 'once' | 'start' | 'move' | 'end';

/** One reused object per recognizer: read it inside the handler, don't keep it. */
export interface Gesture {
  trigger: Trigger;
  phase: Phase;
  /** Current point (pinch: midpoint of the two fingers). */
  x: number;
  y: number;
  /** Point of the previous event of this gesture (drag / pinch), for incremental moves. */
  px: number;
  py: number;
  /** Where the pointer went down. */
  x0: number;
  y0: number;
  /** Pinch: distance ratio and signed angle change since the previous pinch event. */
  scale: number;
  rotate: number;
  /** Wheel: vertical delta in pixels. */
  wheel: number;
  shift: boolean;
  /** Touch drag that continues with the finger left over from a pinch. */
  afterPinch: boolean;
  /** Ignore the rest of this pointer's gesture (e.g. a press that already placed a building). */
  stop(): void;
}

export interface GestureOptions {
  /** Movement in CSS px before a press turns into a drag. */
  tapPx: Record<Device, number>;
  longPressMs: number;
}
export const GESTURE_DEFAULTS: GestureOptions = { tapPx: { mouse: 6, touch: 12 }, longPressMs: 450 };

type State = 'pending' | 'drag' | 'pinch' | 'done';
interface Track {
  id: number;
  device: Device;
  button: MouseButton;
  state: State;
  x0: number;
  y0: number;
  x: number;
  y: number;
  t0: number;
  afterPinch: boolean;
}

export interface Recognizer {
  down(id: number, device: Device, button: number, x: number, y: number, t: number, shift: boolean): void;
  move(id: number, x: number, y: number, shift: boolean): void;
  up(id: number, x: number, y: number, shift: boolean): void;
  /** Pointer lost (pointercancel, blur): end the gesture without a tap. */
  cancel(id: number): void;
  /** Fires due long presses; call when a timer set for `longPressMs` runs out. */
  tick(t: number): void;
  readonly active: number;
}

const BUTTONS: readonly MouseButton[] = ['left', 'middle', 'right'];

export function newGesture(): Gesture {
  return {
    trigger: 'wheel',
    phase: 'once',
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    x0: 0,
    y0: 0,
    scale: 1,
    rotate: 0,
    wheel: 0,
    shift: false,
    afterPinch: false,
    stop() {},
  };
}

const name = (t: Track, kind: 'press' | 'tap' | 'drag' | 'longpress'): GestureTrigger =>
  t.device === 'mouse' ? (`mouse:${t.button}:${kind}` as MouseTrigger) : (`touch:${kind}` as TouchTrigger);

/** Pinch in progress: the two tracks and the previous distance / angle / midpoint. */
interface Pinch {
  a: Track | null;
  b: Track | null;
  d: number;
  ang: number;
  mx: number;
  my: number;
}

class GestureRecognizer implements Recognizer {
  private readonly tracks = new Map<number, Track>();
  private readonly g = newGesture();
  private cur: Track | null = null;
  private readonly pinch: Pinch = { a: null, b: null, d: 1, ang: 0, mx: 0, my: 0 };

  private readonly emit: (g: Gesture) => void;
  private readonly opts: GestureOptions;

  constructor(emit: (g: Gesture) => void, opts: GestureOptions) {
    this.emit = emit;
    this.opts = opts;
    this.g.stop = () => {
      if (this.cur) this.cur.state = 'done';
    };
  }

  get active(): number {
    return this.tracks.size;
  }

  down(id: number, device: Device, button: number, x: number, y: number, t: number, shift: boolean): void {
    const b = BUTTONS[button];
    if (device === 'mouse' && !b) return;
    this.g.shift = shift;
    const tr: Track = {
      id,
      device,
      button: b ?? 'left',
      state: 'pending',
      x0: x,
      y0: y,
      x,
      y,
      t0: t,
      afterPinch: false,
    };
    const first = device === 'touch' ? this.firstTouch() : null;
    this.tracks.set(id, tr);
    if (first) {
      // second finger starts a pinch; a third finger, or one after a finished gesture, is ignored
      if (first.state === 'pending' || first.state === 'drag') this.startPinch(first, tr);
      else tr.state = 'done';
      return;
    }
    this.fire(tr, name(tr, 'press'), 'once', x, y);
  }

  move(id: number, x: number, y: number, shift: boolean): void {
    const t = this.tracks.get(id);
    if (!t || (t.x === x && t.y === y)) return;
    this.g.shift = shift;
    const px = t.x;
    const py = t.y;
    t.x = x;
    t.y = y;
    if (t.state === 'pinch') {
      this.pinchFire('move');
      return;
    }
    if (t.state === 'pending' && hypot(x - t.x0, y - t.y0) > this.opts.tapPx[t.device]) {
      t.state = 'drag';
      this.fire(t, name(t, 'drag'), 'start', t.x0, t.y0);
      return;
    }
    if (t.state === 'drag') this.fire(t, name(t, 'drag'), 'move', px, py);
  }

  up(id: number, x: number, y: number, shift: boolean): void {
    const t = this.tracks.get(id);
    if (!t) return;
    this.move(id, x, y, shift);
    this.tracks.delete(id);
    if (t.state === 'pinch') {
      const P = this.pinch;
      const left = t === P.a ? P.b : P.a;
      this.endPinch(left && this.tracks.has(left.id) ? left : null);
      return;
    }
    if (t.state === 'pending') this.fire(t, name(t, 'tap'), 'once', t.x, t.y);
    else if (t.state === 'drag') this.fire(t, name(t, 'drag'), 'end', t.x, t.y);
  }

  cancel(id: number): void {
    const t = this.tracks.get(id);
    if (!t) return;
    this.tracks.delete(id);
    if (t.state === 'pinch') this.endPinch(null);
    else if (t.state === 'drag') this.fire(t, name(t, 'drag'), 'end', t.x, t.y);
    // the other pinch finger is left without a gesture until it lifts
    for (const o of this.tracks.values()) if (o.state === 'pinch') o.state = 'done';
  }

  tick(now: number): void {
    for (const t of this.tracks.values()) {
      if (t.device !== 'touch' || t.state !== 'pending' || now - t.t0 < this.opts.longPressMs) continue;
      t.state = 'done';
      this.fire(t, 'touch:longpress', 'once', t.x, t.y);
    }
  }

  private fire(t: Track, trigger: GestureTrigger, phase: Phase, px: number, py: number): void {
    this.set(t, trigger, phase, t.x, t.y, px, py);
    this.g.x0 = t.x0;
    this.g.y0 = t.y0;
    this.g.afterPinch = t.afterPinch;
    this.send();
  }

  private set(t: Track, trigger: GestureTrigger, phase: Phase, x: number, y: number, px: number, py: number): void {
    const g = this.g;
    this.cur = t;
    g.trigger = trigger;
    g.phase = phase;
    g.x = x;
    g.y = y;
    g.px = px;
    g.py = py;
    g.scale = 1;
    g.rotate = 0;
    g.wheel = 0;
  }

  private send(): void {
    this.emit(this.g);
    this.cur = null;
  }

  private firstTouch(): Track | null {
    for (const t of this.tracks.values()) if (t.device === 'touch') return t;
    return null;
  }

  private pinchFire(phase: Phase): void {
    const P = this.pinch;
    const { a, b } = P;
    if (!a || !b) return;
    const d = hypot(b.x - a.x, b.y - a.y) || 1;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const start = phase === 'start';
    this.set(a, 'touch:pinch', phase, mx, my, start ? mx : P.mx, start ? my : P.my);
    this.g.x0 = mx;
    this.g.y0 = my;
    this.g.scale = start ? 1 : d / P.d;
    this.g.rotate = start ? 0 : angDiff(P.ang, ang);
    this.g.afterPinch = false;
    this.send();
    P.d = d;
    P.ang = ang;
    P.mx = mx;
    P.my = my;
  }

  private startPinch(a: Track, b: Track): void {
    if (a.state === 'drag') this.fire(a, 'touch:drag', 'end', a.x, a.y);
    this.pinch.a = a;
    this.pinch.b = b;
    a.state = 'pinch';
    b.state = 'pinch';
    this.pinchFire('start');
  }

  private endPinch(left: Track | null): void {
    this.pinchFire('end');
    this.pinch.a = null;
    this.pinch.b = null;
    if (!left) return;
    // the remaining finger continues as a drag from where it is
    left.state = 'drag';
    left.afterPinch = true;
    left.x0 = left.x;
    left.y0 = left.y;
    this.fire(left, 'touch:drag', 'start', left.x, left.y);
  }
}

export function createRecognizer(emit: (g: Gesture) => void, opts: GestureOptions = GESTURE_DEFAULTS): Recognizer {
  return new GestureRecognizer(emit, opts);
}
