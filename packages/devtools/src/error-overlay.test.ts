// errorOverlay: error / rejection texts appended to its box, a slow-load note only until the first frame.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorOverlay, errorText, rejectionText, SLOW_LOAD_NOTE } from './error-overlay.ts';

type Listener = (ev: unknown) => void;

function fakeWindow(): { win: Record<string, unknown>; fire(type: string, ev: unknown): void } {
  const on = new Map<string, Listener>();
  const win = { addEventListener: (type: string, fn: Listener) => on.set(type, fn) };
  return { win, fire: (type, ev) => on.get(type)?.(ev) };
}

/** A stubbed document: the overlay box it creates, or null before the first report. */
type FakeBox = { id: string; textContent: string; style: { cssText: string }; removed: boolean; remove(): void };
function fakeDocument(): { box(): FakeBox | null } {
  let made: FakeBox | null = null;
  vi.stubGlobal('document', {
    createElement: () => {
      const box: FakeBox = { id: '', textContent: '', style: { cssText: '' }, removed: false, remove: () => {} };
      box.remove = () => {
        box.removed = true;
      };
      made = box;
      return made;
    },
    body: { append: vi.fn() },
  });
  return { box: () => made };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('errorOverlay', () => {
  it('formats errors with their source line and rejections with their stack', () => {
    expect(errorText({ message: 'boom', type: 'error', filename: 'a.js', lineno: 3 })).toBe('错误：boom\na.js:3');
    expect(errorText({ message: '', type: 'error', filename: '', lineno: 0 })).toBe('错误：error');
    expect(rejectionText({ stack: 'Error: x\n  at f', message: 'x' })).toBe('错误：Error: x\n  at f');
    expect(rejectionText('plain')).toBe('错误：plain');
    expect(rejectionText(null)).toBe('错误：null');
  });

  it('creates one styled box on the first report and appends each one; the slow-load note only without __ready', () => {
    vi.useFakeTimers();
    const { win, fire } = fakeWindow();
    vi.stubGlobal('window', win);
    const doc = fakeDocument();
    errorOverlay(1000);
    expect(doc.box()).toBe(null);
    fire('error', { message: 'boom', type: 'error', filename: '', lineno: 0 });
    const box = doc.box();
    fire('unhandledrejection', { reason: 'nope' });
    expect(doc.box()).toBe(box);
    expect(box?.id).toBe('err');
    expect(box?.style.cssText).toContain('position:fixed');
    expect(box?.textContent).toBe('错误：boom\n错误：nope\n');
    vi.advanceTimersByTime(1000);
    expect(box?.textContent).toContain(SLOW_LOAD_NOTE);
    win.__ready = true;
    vi.advanceTimersByTime(500);
    expect(box?.textContent).toBe('错误：boom\n错误：nope\n');
    expect(box?.removed).toBe(false);
  });

  it('removes the slow-load note, and its box, when the load finishes late', () => {
    vi.useFakeTimers();
    const { win } = fakeWindow();
    vi.stubGlobal('window', win);
    const doc = fakeDocument();
    errorOverlay(1000);
    vi.advanceTimersByTime(1500);
    expect(doc.box()?.textContent).toBe(`${SLOW_LOAD_NOTE}\n`);
    win.__ready = true;
    vi.advanceTimersByTime(500);
    expect(doc.box()?.removed).toBe(true);
  });

  it('stays quiet at the timeout once the first frame ran', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { ...fakeWindow().win, __ready: true });
    const doc = fakeDocument();
    errorOverlay(1000);
    vi.advanceTimersByTime(1000);
    expect(doc.box()).toBe(null);
  });
});
