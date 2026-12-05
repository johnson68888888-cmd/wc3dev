// errorOverlay: error / rejection texts appended to the element, load-timeout note only while nothing started.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorOverlay, errorText, rejectionText } from './error-overlay.ts';

type Listener = (ev: unknown) => void;

function fakeWindow(): { win: Record<string, unknown>; fire(type: string, ev: unknown): void } {
  const on = new Map<string, Listener>();
  const win = { addEventListener: (type: string, fn: Listener) => on.set(type, fn) };
  return { win, fire: (type, ev) => on.get(type)?.(ev) };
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

  it('unhides the element and appends each report; the timeout note only without __ready', () => {
    vi.useFakeTimers();
    const { win, fire } = fakeWindow();
    vi.stubGlobal('window', win);
    const el = { hidden: true, textContent: '' } as HTMLElement;
    errorOverlay(el, 1000);
    expect(el.hidden).toBe(true);
    fire('error', { message: 'boom', type: 'error', filename: '', lineno: 0 });
    fire('unhandledrejection', { reason: 'nope' });
    expect(el.hidden).toBe(false);
    expect(el.textContent).toBe('错误：boom\n错误：nope\n');
    vi.advanceTimersByTime(1000);
    expect(el.textContent).toContain('加载超时');
  });

  it('stays quiet at the timeout once the first frame ran', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { ...fakeWindow().win, __ready: true });
    const el = { hidden: true, textContent: '' } as HTMLElement;
    errorOverlay(el, 1000);
    vi.advanceTimersByTime(1000);
    expect(el.hidden).toBe(true);
  });
});
