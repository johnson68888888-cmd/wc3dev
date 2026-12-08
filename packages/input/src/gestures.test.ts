// Tests: gesture recognizer turns pointer samples into press / tap / drag / longpress / pinch.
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

describe('mouse', () => {
  it('click = press then tap', () => {
    const { r, log } = setup();
    r.down(-1, 'mouse', 0, 100, 100, 0, false);
    r.move(-1, 103, 102, false);
    r.up(-1, 103, 102, false);
    expect(log).toEqual(['mouse:left:press:once', 'mouse:left:tap:once']);
  });

  it('drag past tapPx: start from the down point, moves with the previous point, end', () => {
    const { r, log, last } = setup();
    r.down(-1, 'mouse', 0, 100, 100, 0, true);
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
    r.down(-3, 'mouse', 2, 0, 0, 0, false);
    r.up(-3, 0, 0, false);
    r.down(-2, 'mouse', 1, 0, 0, 0, false);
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
    r.down(-1, 'mouse', 0, 0, 0, 0, false);
    r.move(-1, 50, 0, false);
    r.up(-1, 50, 0, false);
    expect(log).toEqual(['mouse:left:press']);
  });
});

describe('touch', () => {
  it('tap within 12 px', () => {
    const { r, log } = setup();
    r.down(5, 'touch', 0, 50, 50, 0, false);
    r.move(5, 58, 55, false);
    r.up(5, 58, 55, false);
    expect(log).toEqual(['touch:press:once', 'touch:tap:once']);
  });

  it('long press fires once and replaces the tap', () => {
    const { r, log } = setup();
    r.down(5, 'touch', 0, 50, 50, 1000, false);
    r.tick(1300);
    r.tick(1451);
    r.tick(1600);
    r.up(5, 50, 50, false);
    expect(log).toEqual(['touch:press:once', 'touch:longpress:once']);
  });

  it('a long press starting soon after the previous one fired is a double long press, once', () => {
    const { r, log } = setup();
    r.down(5, 'touch', 0, 50, 50, 1000, false);
    r.tick(1451);
    r.up(5, 50, 50, false);
    r.down(5, 'touch', 0, 50, 50, 1600, false);
    r.tick(2100);
    r.up(5, 50, 50, false);
    r.down(5, 'touch', 0, 50, 50, 2200, false);
    r.tick(2700);
    expect(log.filter((l) => l.includes('long'))).toEqual([
      'touch:longpress:once',
      'touch:doublelongpress:once',
      'touch:longpress:once',
    ]);
  });

  it('a long press long after the previous one is a plain long press', () => {
    const { r, log } = setup();
    r.down(5, 'touch', 0, 50, 50, 1000, false);
    r.tick(1451);
    r.up(5, 50, 50, false);
    r.down(5, 'touch', 0, 50, 50, 3000, false);
    r.tick(3500);
    expect(log.filter((l) => l.includes('long'))).toEqual(['touch:longpress:once', 'touch:longpress:once']);
  });

  it('no long press after the finger started dragging', () => {
    const { r, log } = setup();
    r.down(5, 'touch', 0, 50, 50, 0, false);
    r.move(5, 80, 50, false);
    r.tick(1000);
    r.up(5, 80, 50, false);
    expect(log).toEqual(['touch:press:once', 'touch:drag:start', 'touch:drag:end']);
  });
});

describe('touch pinch', () => {
  it('second finger ends the drag and pinches: scale, rotate, midpoint', () => {
    const { r, log, last } = setup();
    r.down(1, 'touch', 0, 100, 100, 0, false);
    r.move(1, 100, 130, false);
    r.down(2, 'touch', 0, 200, 130, 0, false);
    r.move(2, 300, 130, false);
    expect(log).toEqual([
      'touch:press:once',
      'touch:drag:start',
      'touch:drag:end',
      'touch:pinch:start',
      'touch:pinch:move',
    ]);
    const m = last[4];
    expect(m.scale).toBeCloseTo(2);
    expect(m.rotate).toBeCloseTo(0);
    expect(m).toMatchObject({ x: 200, y: 130, px: 150, py: 130 });
    r.move(1, 300, 230, false);
    expect(last[5].rotate).toBeCloseTo(-Math.PI / 2);
  });

  it('pinch -> one finger left continues as a drag; no tap or long press', () => {
    const { r, log, last } = setup();
    r.down(1, 'touch', 0, 0, 0, 0, false);
    r.down(2, 'touch', 0, 100, 0, 0, false);
    r.up(2, 100, 0, false);
    r.tick(5000);
    r.move(1, 4, 0, false);
    r.up(1, 4, 0, false);
    expect(log).toEqual([
      'touch:press:once',
      'touch:pinch:start',
      'touch:pinch:end',
      'touch:drag:start',
      'touch:drag:move',
      'touch:drag:end',
    ]);
    expect(last[3]?.afterPinch).toBe(true);
    expect(last[4]).toMatchObject({ x: 4, px: 0 });
  });
});

describe('touch pinch: extra fingers and cancel', () => {
  it('third finger is ignored; cancel ends the pinch', () => {
    const { r, log } = setup();
    r.down(1, 'touch', 0, 0, 0, 0, false);
    r.down(2, 'touch', 0, 100, 0, 0, false);
    r.down(3, 'touch', 0, 50, 50, 0, false);
    r.move(3, 80, 80, false);
    r.cancel(1);
    r.move(2, 120, 0, false);
    r.up(2, 120, 0, false);
    r.up(3, 80, 80, false);
    expect(log).toEqual(['touch:press:once', 'touch:pinch:start', 'touch:pinch:end']);
    expect(r.active).toBe(0);
  });
});

describe('double taps', () => {
  it('quick taps near the same spot count up; a slow, distant or other-button tap starts again at 1', () => {
    const { r, last } = setup();
    const click = (button: number, x: number, t: number): void => {
      r.down(-1 - button, 'mouse', button, x, 100, t, false);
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
