// Vitest: pointer lock keeps a virtual cursor in the window, the game reads it, page elements get forwarded clicks.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Bindings } from './bindings.ts';
import { createInput, type Input } from './input.ts';
import { isForwarded } from './pointer-lock.ts';

class FakeElement extends EventTarget {
  tagName = 'DIV';
  isContentEditable = false;
  isConnected = true;
  hidden = false;
  style: Record<string, string> = {};
  parentElement: FakeElement | null = null;
  readonly got: string[] = [];
  requestPointerLock = vi.fn(async () => {});
  setPointerCapture(): void {}
  contains(o: unknown): boolean {
    for (let n = o as FakeElement | null; n; n = n.parentElement) if (n === this) return true;
    return false;
  }
  override dispatchEvent(e: Event): boolean {
    this.got.push(e.type);
    return super.dispatchEvent(e);
  }
}
class FakeMouse extends Event {
  constructor(type: string, init: Record<string, unknown>) {
    super(type, init);
    for (const k of ['clientX', 'clientY', 'button', 'buttons', 'pointerId', 'pointerType'])
      Object.defineProperty(this, k, { value: init[k] });
  }
}
const BINDINGS = { select: ['mouse:left:tap'], menu: ['mouse:right:press'] } as const satisfies Bindings;

let win: EventTarget;
let doc: EventTarget & { pointerLockElement: unknown; elementFromPoint: () => unknown; exitPointerLock: () => void };
let canvas: FakeElement;
let cursor: FakeElement;
let button: FakeElement;
let under: unknown;
let allow = true;
let input: Input<keyof typeof BINDINGS>;
let taps: string[];

function ev(type: string, props: Record<string, unknown>): Event {
  const e = new Event(type, { cancelable: true });
  const base = { pointerType: 'mouse', pointerId: 1, button: 0, buttons: 0, shiftKey: false, timeStamp: 0 };
  for (const [k, v] of Object.entries({ ...base, ...props })) Object.defineProperty(e, k, { value: v });
  return e;
}
const move = (dx: number, dy: number): boolean =>
  win.dispatchEvent(ev('pointermove', { button: -1, movementX: dx, movementY: dy, clientX: 5, clientY: 5 }));
const lock = (): void => {
  doc.pointerLockElement = canvas;
  doc.dispatchEvent(new Event('pointerlockchange'));
};

beforeEach(() => {
  win = new EventTarget();
  doc = Object.assign(new EventTarget(), {
    pointerLockElement: null,
    elementFromPoint: () => under,
    exitPointerLock: () => {
      doc.pointerLockElement = null;
      doc.dispatchEvent(new Event('pointerlockchange'));
    },
  });
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('innerWidth', 800);
  vi.stubGlobal('innerHeight', 600);
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('PointerEvent', FakeMouse);
  vi.stubGlobal('MouseEvent', FakeMouse);
  canvas = new FakeElement();
  cursor = new FakeElement();
  button = new FakeElement();
  under = canvas;
  allow = true;
  taps = [];
  input = createInput(canvas as unknown as HTMLElement, BINDINGS, {
    lock: { cursor: cursor as unknown as HTMLElement, auto: () => allow },
  });
  input.on({ select: (g) => taps.push(`${g.x},${g.y}`) });
});
afterEach(() => {
  input.destroy();
  vi.unstubAllGlobals();
});

it('a press asks for the lock when allowed and still clicks where it is; the cursor shows while locked', () => {
  allow = false;
  canvas.dispatchEvent(ev('pointerdown', { clientX: 10, clientY: 20 }));
  expect(canvas.requestPointerLock).not.toHaveBeenCalled();
  win.dispatchEvent(ev('pointerup', { clientX: 10, clientY: 20 }));
  allow = true;
  canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 50 }));
  win.dispatchEvent(ev('pointerup', { clientX: 100, clientY: 50 }));
  expect(canvas.requestPointerLock).toHaveBeenCalledOnce();
  expect(taps).toEqual(['10,20', '100,50']);
  expect(cursor.hidden).toBe(true);
  lock();
  expect([input.locked, cursor.hidden]).toEqual([true, false]);
  input.unlock();
  expect([input.locked, cursor.hidden]).toEqual([false, true]);
});

it('confine: a press has the shell hold the real cursor (no pointer lock, no drawn cursor); unlock lets it go', () => {
  const held: boolean[] = [];
  input.destroy();
  input = createInput(canvas as unknown as HTMLElement, BINDINGS, {
    lock: { cursor: cursor as unknown as HTMLElement, auto: () => allow, confine: (on) => held.push(on) },
  });
  input.on({ select: (g) => taps.push(`${g.x},${g.y}`) });
  canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 50 }));
  win.dispatchEvent(ev('pointerup', { clientX: 100, clientY: 50 }));
  canvas.dispatchEvent(ev('pointerdown', { clientX: 120, clientY: 60 }));
  win.dispatchEvent(ev('pointerup', { clientX: 120, clientY: 60 }));
  expect(canvas.requestPointerLock).not.toHaveBeenCalled();
  expect([held, input.locked, cursor.hidden, taps]).toEqual([[true], false, true, ['100,50', '120,60']]);
  input.unlock();
  input.unlock();
  expect(held).toEqual([true, false]);
});

it('locked: movement drives a cursor kept inside the window, and taps land at the cursor', () => {
  canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 50 }));
  win.dispatchEvent(ev('pointerup', { clientX: 100, clientY: 50 }));
  lock();
  move(-100, -50); // the first locked move is skipped (browsers may report the parked OS cursor's jump)
  move(30, -10);
  expect([input.pointer.x, input.pointer.y, input.pointer.inside]).toEqual([130, 40, true]);
  expect(cursor.style.transform).toBe('translate(130px, 40px)');
  move(5000, -5000);
  expect([input.pointer.x, input.pointer.y]).toEqual([799, 0]);
  canvas.dispatchEvent(ev('pointerdown', { clientX: 5, clientY: 5 }));
  win.dispatchEvent(ev('pointerup', { clientX: 5, clientY: 5 }));
  expect(taps.at(-1)).toBe('799,0');
});

it('locked: hover, press and click over a page element go to it, not to the game', () => {
  lock();
  move(0, 0);
  under = button;
  move(1, 1);
  expect(button.got).toEqual(['pointerover', 'mouseover', 'pointerenter', 'mouseenter', 'pointermove', 'mousemove']);
  button.got.length = 0;
  canvas.dispatchEvent(ev('pointerdown', { clientX: 5, clientY: 5 }));
  win.dispatchEvent(ev('pointerup', { clientX: 5, clientY: 5 }));
  expect(button.got).toEqual(['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
  expect(taps).toEqual([]);
  under = canvas;
  move(1, 1);
  expect(button.got.slice(-4)).toEqual(['pointerout', 'mouseout', 'pointerleave', 'mouseleave']);
});

it('unlocking while hovering a page element dispatches leave events so hover/tooltips do not stick', () => {
  lock();
  move(0, 0);
  under = button;
  move(1, 1);
  button.got.length = 0;
  input.unlock();
  expect(button.got).toEqual(['pointerout', 'mouseout', 'pointerleave', 'mouseleave']);
});

it('locked: sensitivity scales virtual cursor movement', () => {
  input.destroy();
  let sens = 2;
  input = createInput(canvas as unknown as HTMLElement, BINDINGS, {
    lock: { cursor: cursor as unknown as HTMLElement, auto: () => allow, sensitivity: () => sens },
  });
  canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 100 }));
  win.dispatchEvent(ev('pointerup', { clientX: 100, clientY: 100 }));
  lock();
  move(0, 0);
  move(20, -10);
  expect([input.pointer.x, input.pointer.y]).toEqual([140, 80]);
  sens = 0.5;
  move(20, 20);
  expect([input.pointer.x, input.pointer.y]).toEqual([150, 90]);
});

it('locked: dragging from a page element to the canvas keeps pointermove/up on the pressed element', () => {
  const forwardedTypes: string[] = [];
  for (const type of ['pointerdown', 'pointermove', 'pointerup'])
    button.addEventListener(type, (e) => {
      if (isForwarded(e)) forwardedTypes.push(e.type);
    });
  lock();
  move(0, 0);
  under = button;
  move(10, 10);
  button.got.length = 0;
  forwardedTypes.length = 0;
  canvas.dispatchEvent(ev('pointerdown', { clientX: 5, clientY: 5, buttons: 1 }));
  under = canvas;
  move(50, -30);
  win.dispatchEvent(ev('pointerup', { clientX: 5, clientY: 5, buttons: 0 }));
  expect(forwardedTypes).toEqual(['pointerdown', 'pointermove', 'pointerup']);
  expect(button.got).not.toContain('click');
  expect(taps).toEqual([]);
});

it('locked: a range input under the cursor follows it while pressed (input events), change on release', () => {
  const slider = Object.assign(new FakeElement(), {
    type: 'range',
    min: '0',
    max: '1',
    value: '0.5',
    disabled: false,
    closest(this: unknown) {
      return this;
    },
    getBoundingClientRect: () => ({ left: 100, width: 200 }),
  });
  lock();
  move(0, 0);
  under = slider;
  move(150, 0); // cursor at 150: a quarter along the slider
  canvas.dispatchEvent(ev('pointerdown', { clientX: 5, clientY: 5, buttons: 1 }));
  expect(slider.value).toBe('0.25');
  under = canvas;
  move(1000, 0); // past its right end: full
  expect(slider.value).toBe('1');
  win.dispatchEvent(ev('pointerup', { clientX: 5, clientY: 5 }));
  move(-700, 0);
  expect(slider.value).toBe('1');
  expect(slider.got.filter((t) => t === 'input' || t === 'change')).toEqual(['input', 'input', 'change']);
});

it('a window resize (fullscreen) keeps the drawn cursor shown inside it, and re-sends the shell hold', () => {
  lock();
  move(0, 0);
  move(700, 500);
  vi.stubGlobal('innerWidth', 400);
  vi.stubGlobal('innerHeight', 300);
  cursor.hidden = true;
  win.dispatchEvent(new Event('resize'));
  expect([cursor.hidden, cursor.style.transform]).toEqual([false, 'translate(399px, 299px)']);
  input.destroy();
  const held: boolean[] = [];
  input = createInput(canvas as unknown as HTMLElement, BINDINGS, {
    lock: { cursor: cursor as unknown as HTMLElement, auto: () => allow, confine: (on) => held.push(on) },
  });
  canvas.dispatchEvent(ev('pointerdown', { clientX: 100, clientY: 50 }));
  win.dispatchEvent(new Event('resize'));
  input.unlock();
  win.dispatchEvent(new Event('resize'));
  expect(held).toEqual([true, true, false]);
});

it('follow: unlocked, the drawn cursor tracks the real one while follow() holds; a resize or leaving hides it', () => {
  let full = true;
  input.destroy();
  input = createInput(canvas as unknown as HTMLElement, BINDINGS, {
    lock: { cursor: cursor as unknown as HTMLElement, auto: () => allow, follow: () => full },
  });
  const at = (x: number, y: number): boolean =>
    win.dispatchEvent(ev('pointermove', { button: -1, movementX: 0, movementY: 0, clientX: x, clientY: y }));
  at(300, 200);
  expect([cursor.hidden, cursor.style.transform]).toEqual([false, 'translate(300px, 200px)']);
  win.dispatchEvent(Object.assign(new Event('pointerout'), { relatedTarget: null }));
  expect(cursor.hidden).toBe(true);
  at(310, 210);
  full = false;
  win.dispatchEvent(new Event('resize'));
  expect(cursor.hidden).toBe(true);
  at(320, 220);
  expect([cursor.hidden, cursor.style.transform]).toEqual([true, 'translate(310px, 210px)']);
});
