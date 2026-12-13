// Tests: gesture recognizer turns mouse samples into press / tap / drag.
import { describe, expect, it } from 'vitest';
import { createRecognizer } from './gestures.ts';
import type { Gesture } from './triggers.ts';

function setup() {
  const log: string[] = [];
  const last: Gesture[] = [];
  const r = createRecognizer((g) => {
    log.push(`${g.trigger}:${g.phase}`);
    last.push({ ...g });
  });
  return { r, log, last };
}

describe(() => {
  it('click = press then tap', () => {
    const { r, log } = setup();
    r.down(-1, 0, 100, 100, 0, false);
    r.move(-1, 103, 102, false);
    r.up(-1, 103, 102, false);
    expect(log).toEqual(['mouse:left:press:once', 'mouse:left:tap:once']);
  });

  it('drag past tapPx: start from the down point, moves with the previous point, end', () => {
    const { r, log, last } = setup();
    r.down(-1, 0, 100, 100, 0, true);
    r.move(-1, 110, 100, true);
    r.move(-1, 120, 105, true);
    r.up(-1, 120, 105, true);
    expect(log).toEqual([
      'mouse:left:press:once',
      'mouse:left:drag:start',
      'mouse:left:drag:move',
      'mouse:left:drag:end',
    ]);
    expect(last[1]).toMatchObject({ x: 110, px: 100, x0: 100 });
    expect(last[2]).toMatchObject({ x: 120, y: 105, px: 110, py: 100, shift: true });
  });

  it('buttons are separate gestures', () => {
    const { r, log } = setup();
    r.down(-3, 2, 0, 0, 0, false);
    r.up(-3, 0, 0, false);
    r.down(-2, 1, 0, 0, 0, false);
    r.move(-2, 30, 0, false);
    expect(log).toEqual([
      'mouse:right:press:once',
      'mouse:right:tap:once',
      'mouse:middle:press:once',
      'mouse:middle:drag:start',
    ]);
  });

  it('stop() in the press handler suppresses tap and drag', () => {
    const log: string[] = [];
    const r = createRecognizer((g) => {
      log.push(g.trigger);
      if (g.trigger === 'mouse:left:press') g.stop();
    });
    r.down(-1, 0, 0, 0, 0, false);
    r.move(-1, 50, 0, false);
    r.up(-1, 50, 0, false);
    expect(log).toEqual(['mouse:left:press']);
  });
});

describe('double clicks', () => {
  it('quick taps near the same spot count up; a slow, distant or other-button tap starts again at 1', () => {
    const { r, last } = setup();
    const click = (button: number, x: number, t: number): void => {
      r.down(-1 - button, button, x, 100, t, false);
      r.up(-1 - button, x, 100, false);
    };
    click(0, 100, 0);
    click(0, 104, 200);
    click(0, 104, 400);
    click(0, 104, 1000);
    click(0, 200, 1100);
    click(2, 200, 1200);
    const taps = last.filter((g) => g.trigger.endsWith('tap')).map((g) => g.taps);
    expect(taps).toEqual([1, 2, 3, 1, 1, 1]);
    expect(last.filter((g) => g.trigger.endsWith('press')).every((g) => g.taps === 1)).toBe(true);
  });
});
