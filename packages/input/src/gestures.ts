// Pure gesture recognizer: mouse samples in, triggers (press / tap / drag) out. No DOM.
import { hypot } from '@wc3dev/core';
import {
  GESTURE_DEFAULTS,
  type Gesture,
  type GestureOptions,
  type MouseButton,
  type MouseTrigger,
  newGesture,
  type Phase,
  type Recognizer,
} from './triggers.ts';

type State = 'pending' | 'drag' | 'done';
interface Track {
  button: MouseButton;
  state: State;
  x0: number;
  y0: number;
  x: number;
  y: number;
  t0: number;
}

const BUTTONS: readonly MouseButton[] = ['left', 'middle', 'right'];

const name = (t: Track, kind: 'press' | 'tap' | 'drag'): MouseTrigger => `mouse:${t.button}:${kind}`;

class GestureRecognizer implements Recognizer {
  private readonly tracks = new Map<number, Track>();
  private readonly g = newGesture();
  private cur: Track | null = null;
  /** The last tap (trigger, press time, point, count), for double clicks; `taps` is the count the next fire reports. */
  private readonly lastTap = { trigger: '', t: 0, x: 0, y: 0, n: 0 };
  private taps = 1;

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

  down(id: number, button: number, x: number, y: number, t: number, shift: boolean, alt = false): void {
    const b = BUTTONS[button];
    if (!b) return;
    this.g.shift = shift;
    this.g.alt = alt;
    const tr: Track = { button: b, state: 'pending', x0: x, y0: y, x, y, t0: t };
    this.tracks.set(id, tr);
    this.fire(tr, name(tr, 'press'), 'once', x, y);
  }

  move(id: number, x: number, y: number, shift: boolean, alt = false): void {
    const t = this.tracks.get(id);
    if (!t || (t.x === x && t.y === y)) return;
    this.g.shift = shift;
    this.g.alt = alt;
    const px = t.x;
    const py = t.y;
    t.x = x;
    t.y = y;
    if (t.state === 'pending' && hypot(x - t.x0, y - t.y0) > this.opts.tapPx) {
      t.state = 'drag';
      this.fire(t, name(t, 'drag'), 'start', t.x0, t.y0);
      return;
    }
    if (t.state === 'drag') this.fire(t, name(t, 'drag'), 'move', px, py);
  }

  up(id: number, x: number, y: number, shift: boolean, alt = false): void {
    const t = this.tracks.get(id);
    if (!t) return;
    this.move(id, x, y, shift, alt);
    this.tracks.delete(id);
    if (t.state === 'pending') this.tap(t);
    else if (t.state === 'drag') this.fire(t, name(t, 'drag'), 'end', t.x, t.y);
  }

  cancel(id: number): void {
    const t = this.tracks.get(id);
    if (!t) return;
    this.tracks.delete(id);
    if (t.state === 'drag') this.fire(t, name(t, 'drag'), 'end', t.x, t.y);
  }

  /** Tap, counting quick repeats near the same spot. */
  private tap(t: Track): void {
    const L = this.lastTap;
    const trigger = name(t, 'tap');
    const near = hypot(t.x - L.x, t.y - L.y) <= this.opts.tapPx * 2;
    L.n = L.n && L.trigger === trigger && t.t0 - L.t <= this.opts.doubleTapMs && near ? L.n + 1 : 1;
    L.trigger = trigger;
    L.t = t.t0;
    L.x = t.x;
    L.y = t.y;
    this.taps = L.n;
    this.fire(t, trigger, 'once', t.x, t.y);
    this.taps = 1;
  }

  private fire(t: Track, trigger: MouseTrigger, phase: Phase, px: number, py: number): void {
    const g = this.g;
    this.cur = t;
    g.trigger = trigger;
    g.phase = phase;
    g.x = t.x;
    g.y = t.y;
    g.px = px;
    g.py = py;
    g.x0 = t.x0;
    g.y0 = t.y0;
    g.wheel = 0;
    g.taps = this.taps;
    this.emit(g);
    this.cur = null;
  }
}

export function createRecognizer(emit: (g: Gesture) => void, opts: GestureOptions = GESTURE_DEFAULTS): Recognizer {
  return new GestureRecognizer(emit, opts);
}
