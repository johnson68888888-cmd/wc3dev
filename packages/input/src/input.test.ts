// Vitest: the DOM side of createInput driven by synthetic events on stub window / element targets.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bindings } from './bindings.ts';
import { captureKey, createInput, type Input } from './input.ts';
import type { Gesture } from './triggers.ts';

class FakeElement extends EventTarget {
  tagName = 'CANVAS';
  isContentEditable = false;
  style = {};
  setPointerCapture(): void {}
}
const BINDINGS = {
  select: ['mouse:left:tap', 'touch:tap'],
  ping: ['mouse:left:Alt+tap'],
  pan: ['mouse:middle:drag', 'touch:drag'],
  cancel: ['key:Escape', 'mouse:right:press'],
  zoom: ['wheel'],
  up: ['key:KeyW'],
  store: ['key:Ctrl+KeyW'],
} as const satisfies Bindings;
type Action = keyof typeof BINDINGS;

let win: EventTarget;
let el: FakeElement;
let input: Input<Action>;
let log: string[];
const onDevice = vi.fn();

/** An event of `type` carrying `props` (PointerEvent / KeyboardEvent / WheelEvent fields are plain values here). */
function ev(type: string, props: Record<string, unknown> = {}): Event {
  const e = new Event(type, { cancelable: true });
  for (const [k, v] of Object.entries({ timeStamp: 0, shiftKey: false, altKey: false, ...props }))
    Object.defineProperty(e, k, { value: v });
  return e;
}
const mouse = (type: string, x: number, button = 0, buttons = 0, more: Record<string, unknown> = {}): Event =>
  ev(type, {
    pointerType: 'mouse',
    pointerId: 1,
    clientX: x,
    clientY: 0,
    button,
    buttons,
    movementX: 3,
    movementY: 0,
    ...more,
  });
const finger = (type: string, x: number): Event =>
  ev(type, { pointerType: 'touch', pointerId: 7, clientX: x, clientY: 0, button: 0, buttons: 1 });
const key = (type: string, code: string, more: Record<string, unknown> = {}): Event =>
  ev(type, { code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...more });
const record =
  (name: string) =>
  (g: Gesture): void => {
    log.push(`${name}:${g.phase}@${g.x}`);
  };

beforeEach(() => {
  win = new EventTarget();
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('innerWidth', 800);
  vi.stubGlobal('innerHeight', 600);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('HTMLElement', FakeElement);
  el = new FakeElement();
  log = [];
  onDevice.mockClear();
  input = createInput(el as unknown as HTMLElement, BINDINGS, { onDevice });
  input.on({
    select: record('select'),
    pan: record('pan'),
    cancel: record('cancel'),
    zoom: record('zoom'),
    ping: record('ping'),
  });
});
afterEach(() => {
  input.destroy();
  vi.unstubAllGlobals();
});

describe('createInput pointer', () => {
  it('starts at the window centre and turns off browser touch gestures on the element', () => {
    expect(input.pointer).toMatchObject({ x: 400, y: 300, inside: false, touch: false });
    expect(el.style).toEqual({ touchAction: 'none' });
  });

  it('a mouse click is a tap at the release point; a middle-button drag runs start → move → end', () => {
    el.dispatchEvent(mouse('pointerdown', 10));
    win.dispatchEvent(mouse('pointerup', 12));
    expect(log).toEqual(['select:once@12']);
    expect(input.pointer).toMatchObject({ x: 10, inside: false });
    log = [];
    el.dispatchEvent(mouse('pointerdown', 10, 1));
    win.dispatchEvent(mouse('pointermove', 40, -1, 4));
    win.dispatchEvent(mouse('pointerup', 50, 1));
    expect(log.map((l) => l.split('@')[0])).toEqual(['pan:start', 'pan:move', 'pan:end']);
    expect(input.pointer).toMatchObject({ x: 40, inside: true });
  });

  it('Alt+click fires the Alt+ binding instead of the plain one; without a binding Alt falls back to it', () => {
    el.dispatchEvent(mouse('pointerdown', 10, 0, 1, { altKey: true }));
    win.dispatchEvent(mouse('pointerup', 10, 0, 0, { altKey: true }));
    expect(log).toEqual(['ping:once@10']);
    log = [];
    el.dispatchEvent(mouse('pointerdown', 10, 2, 2, { altKey: true }));
    expect(log).toEqual(['cancel:once@10']);
  });

  it('a right button pressed while the left is held arrives as pointermove and still presses', () => {
    el.dispatchEvent(mouse('pointerdown', 10));
    win.dispatchEvent(mouse('pointermove', 10, 2, 1 | 2));
    expect(log).toEqual(['cancel:once@10']);
  });

  it('touch taps report the device switch once; mouse movement switches back', () => {
    el.dispatchEvent(finger('pointerdown', 5));
    win.dispatchEvent(finger('pointerup', 5));
    el.dispatchEvent(finger('pointerdown', 5));
    win.dispatchEvent(finger('pointerup', 6));
    expect(log).toEqual(['select:once@5', 'select:once@6']);
    expect(onDevice.mock.calls).toEqual([[true]]);
    win.dispatchEvent(mouse('pointermove', 5, -1));
    expect(input.pointer.touch).toBe(false);
    expect(onDevice.mock.calls).toEqual([[true], [false]]);
  });
});

describe('createInput keys and wheel', () => {
  it('keys fire their action once and stay held until keyup or blur; editable targets are ignored', () => {
    const esc = key('keydown', 'Escape');
    win.dispatchEvent(esc);
    expect(log).toEqual(['cancel:once@400']);
    expect(esc.defaultPrevented).toBe(true);
    win.dispatchEvent(key('keydown', 'KeyW'));
    win.dispatchEvent(key('keydown', 'KeyW', { repeat: true }));
    expect(input.held('up')).toBe(true);
    win.dispatchEvent(key('keyup', 'KeyW'));
    expect(input.held('up')).toBe(false);
    win.dispatchEvent(key('keydown', 'KeyW'));
    win.dispatchEvent(ev('blur'));
    expect(input.held('up')).toBe(false);
    const field = Object.assign(new FakeElement(), { tagName: 'INPUT' });
    win.dispatchEvent(key('keydown', 'Escape', { target: field }));
    win.dispatchEvent(key('keydown', 'Escape', { ctrlKey: true }));
    expect(log).toHaveLength(1);
  });

  it('Ctrl (or ⌘) + key fires the Ctrl+ binding instead of the plain one; Alt combinations fire nothing', () => {
    input.on({ store: (g) => log.push(`store:${g.shift}`), up: () => log.push('up') });
    const ctrl = key('keydown', 'KeyW', { ctrlKey: true });
    win.dispatchEvent(ctrl);
    win.dispatchEvent(key('keydown', 'KeyW', { metaKey: true, shiftKey: true }));
    win.dispatchEvent(key('keydown', 'KeyW', { altKey: true }));
    expect(log).toEqual(['store:false', 'store:true']);
    expect(ctrl.defaultPrevented).toBe(true);
  });

  it('wheel deltas are in pixels whatever the delta mode', () => {
    const wheels: number[] = [];
    input.on({ zoom: (g) => wheels.push(g.wheel) });
    for (const deltaMode of [0, 1, 2]) el.dispatchEvent(ev('wheel', { deltaY: 3, deltaMode }));
    expect(wheels).toEqual([3, 120, 2400]);
  });

  it('destroy removes every listener', () => {
    input.destroy();
    el.dispatchEvent(mouse('pointerdown', 10));
    win.dispatchEvent(mouse('pointerup', 10));
    win.dispatchEvent(key('keydown', 'Escape'));
    expect(log).toEqual([]);
  });
});

describe('held() hot path', () => {
  it('rebind clears pressed keys', () => {
    win.dispatchEvent(key('keydown', 'KeyW'));
    input.rebind(BINDINGS);
    expect(input.held('up')).toBe(false);
  });

  it('1e6 held() calls (bound, unbound, pressed) do not allocate', () => {
    win.dispatchEvent(key('keydown', 'KeyW'));
    const run = (n: number): number => {
      let hits = 0;
      for (let i = 0; i < n; i++) {
        if (input.held('up')) hits++;
        if (input.held('pan')) hits++;
        if (input.held('cancel')) hits++;
      }
      return hits;
    };
    run(300_000);
    // Heap deltas are noisy under load (JIT feedback, a GC mid-run); a real per-call allocation shows in every trial.
    const deltas: number[] = [];
    for (let t = 0; t < 7; t++) {
      globalThis.gc?.();
      const before = process.memoryUsage().heapUsed;
      expect(run(1_000_000)).toBe(1_000_000);
      deltas.push(Math.abs(process.memoryUsage().heapUsed - before));
    }
    expect(Math.min(...deltas)).toBeLessThan(100_000);
  });
});

describe('createInput rebinding', () => {
  it('rebind moves a key to another action; handlers stay', () => {
    input.rebind({ ...BINDINGS, cancel: ['key:KeyQ'], up: ['key:Escape'] });
    win.dispatchEvent(key('keydown', 'Escape'));
    expect(input.held('up')).toBe(true);
    win.dispatchEvent(key('keydown', 'KeyQ'));
    expect(log).toEqual(['cancel:once@400']);
  });

  it('captureKey takes the next key press before every action, once; cancel drops it', () => {
    const took: string[] = [];
    // browsers run window capture listeners first; this stub window runs listeners in the order they were added
    input.destroy();
    captureKey((c) => took.push(c));
    input = createInput(el as unknown as HTMLElement, BINDINGS);
    input.on({ cancel: record('cancel') });
    win.dispatchEvent(key('keydown', 'Escape'));
    win.dispatchEvent(key('keydown', 'Escape'));
    expect([took, log]).toEqual([['Escape'], ['cancel:once@400']]);
    captureKey((c) => took.push(c))();
    win.dispatchEvent(key('keydown', 'KeyQ'));
    expect(took).toEqual(['Escape']);
  });
});
