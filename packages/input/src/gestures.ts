// Pure gesture recognizer: pointer samples in, triggers (press / tap / drag / longpress / pinch) out. No DOM.
import { angDiff } from '@wc3dev/core';

export type Device = 'mouse' | 'touch';
export type MouseButton = 'left' | 'middle' | 'right';
export type MouseTrigger = `mouse:${MouseButton}:${'press' | 'tap' | 'drag'}`;
export type TouchTrigger = `touch:${'press' | 'tap' | 'drag' | 'longpress' | 'pinch'}`;
export type GestureTrigger = MouseTrigger | TouchTrigger;
export type Phase = 'once' | 'start' | 'move' | 'end';

/** One reused object per recognizer: read it inside the handler, don't keep it. */
export interface Gesture {
  trigger: GestureTrigger | 'wheel' | `key:${string}`;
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

export function createRecognizer(emit: (g: Gesture) => void, opts: GestureOptions = GESTURE_DEFAULTS): Recognizer {
  const tracks = new Map<number, Track>();
  const g = newGesture();
  let cur: Track | null = null;
  g.stop = () => {
    if (cur) cur.state = 'done';
  };
  // pinch state: the two tracks and the previous distance / angle / midpoint
  let pa: Track | null = null;
  let pb: Track | null = null;
  let pd = 1;
  let pAng = 0;
  let pmx = 0;
  let pmy = 0;

  function fire(t: Track, trigger: GestureTrigger, phase: Phase, px: number, py: number): void {
    cur = t;
    g.trigger = trigger;
    g.phase = phase;
    g.x = t.x;
    g.y = t.y;
    g.px = px;
    g.py = py;
    g.x0 = t.x0;
    g.y0 = t.y0;
    g.scale = 1;
    g.rotate = 0;
    g.wheel = 0;
    g.afterPinch = t.afterPinch;
    emit(g);
    cur = null;
  }
  const name = (t: Track, kind: 'press' | 'tap' | 'drag' | 'longpress'): GestureTrigger =>
    t.device === 'mouse' ? (`mouse:${t.button}:${kind}` as MouseTrigger) : (`touch:${kind}` as TouchTrigger);

  function firstTouch(): Track | null {
    for (const t of tracks.values()) if (t.device === 'touch') return t;
    return null;
  }

  function pinchFire(phase: Phase): void {
    if (!pa || !pb) return;
    const d = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
    const ang = Math.atan2(pb.y - pa.y, pb.x - pa.x);
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    cur = pa;
    g.trigger = 'touch:pinch';
    g.phase = phase;
    g.x = mx;
    g.y = my;
    g.px = phase === 'start' ? mx : pmx;
    g.py = phase === 'start' ? my : pmy;
    g.x0 = mx;
    g.y0 = my;
    g.scale = phase === 'start' ? 1 : d / pd;
    g.rotate = phase === 'start' ? 0 : angDiff(pAng, ang);
    g.wheel = 0;
    g.afterPinch = false;
    emit(g);
    cur = null;
    pd = d;
    pAng = ang;
    pmx = mx;
    pmy = my;
  }

  function startPinch(a: Track, b: Track): void {
    if (a.state === 'drag') fire(a, 'touch:drag', 'end', a.x, a.y);
    pa = a;
    pb = b;
    a.state = 'pinch';
    b.state = 'pinch';
    pinchFire('start');
  }

  function endPinch(left: Track | null): void {
    pinchFire('end');
    pa = null;
    pb = null;
    if (!left) return;
    // the remaining finger continues as a drag from where it is
    left.state = 'drag';
    left.afterPinch = true;
    left.x0 = left.x;
    left.y0 = left.y;
    fire(left, 'touch:drag', 'start', left.x, left.y);
  }

  function move(id: number, x: number, y: number, shift: boolean): void {
    const t = tracks.get(id);
    if (!t || (t.x === x && t.y === y)) return;
    g.shift = shift;
    const px = t.x;
    const py = t.y;
    t.x = x;
    t.y = y;
    if (t.state === 'pinch') {
      pinchFire('move');
      return;
    }
    if (t.state === 'pending' && Math.hypot(x - t.x0, y - t.y0) > opts.tapPx[t.device]) {
      t.state = 'drag';
      fire(t, name(t, 'drag'), 'start', t.x0, t.y0);
      return;
    }
    if (t.state === 'drag') fire(t, name(t, 'drag'), 'move', px, py);
  }

  return {
    get active() {
      return tracks.size;
    },
    down(id, device, button, x, y, t, shift) {
      const b = BUTTONS[button];
      if (device === 'mouse' && !b) return;
      g.shift = shift;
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
      const first = device === 'touch' ? firstTouch() : null;
      tracks.set(id, tr);
      if (first) {
        // second finger starts a pinch; a third finger, or one after a finished gesture, is ignored
        if (first.state === 'pending' || first.state === 'drag') startPinch(first, tr);
        else tr.state = 'done';
        return;
      }
      fire(tr, name(tr, 'press'), 'once', x, y);
    },
    move,
    up(id, x, y, shift) {
      const t = tracks.get(id);
      if (!t) return;
      move(id, x, y, shift);
      tracks.delete(id);
      if (t.state === 'pinch') {
        const left = t === pa ? pb : pa;
        endPinch(left && tracks.has(left.id) ? left : null);
        return;
      }
      if (t.state === 'pending') fire(t, name(t, 'tap'), 'once', t.x, t.y);
      else if (t.state === 'drag') fire(t, name(t, 'drag'), 'end', t.x, t.y);
    },
    cancel(id) {
      const t = tracks.get(id);
      if (!t) return;
      tracks.delete(id);
      if (t.state === 'pinch') endPinch(null);
      else if (t.state === 'drag') fire(t, name(t, 'drag'), 'end', t.x, t.y);
      // the other pinch finger is left without a gesture until it lifts
      for (const o of tracks.values()) if (o.state === 'pinch') o.state = 'done';
    },
    tick(now) {
      for (const t of tracks.values()) {
        if (t.device !== 'touch' || t.state !== 'pending' || now - t.t0 < opts.longPressMs) continue;
        t.state = 'done';
        fire(t, 'touch:longpress', 'once', t.x, t.y);
      }
    },
  };
}
