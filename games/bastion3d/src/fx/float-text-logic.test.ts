// Vitest: floating combat text decisions (fan-out, life, fade, transform) from the FLOAT_TEXT table.
import { describe, expect, it } from 'vitest';
import { FLOAT_TEXT } from '../data/float-text.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { hitId, hitTarget, hitType } from '../sim/events.ts';
import {
  type FloatShown,
  type FloatSlot,
  fanOffset,
  fanRise,
  floatColor,
  floatDamageText,
  floatDone,
  floatFreeSlot,
  floatHeight,
  floatLife,
  floatMergeInto,
  floatOpacity,
  floatScale,
  floatShow,
  floatSnap,
  floatTransform,
} from './float-text-logic.ts';

describe('float text', () => {
  it('spreads slots around the middle, then stacks full rows higher', () => {
    const row = Array.from({ length: FLOAT_TEXT.fan }, (_, n) => fanOffset(n));
    expect(row[0]).toBe(0);
    expect(new Set(row).size).toBe(FLOAT_TEXT.fan);
    expect(row.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(FLOAT_TEXT.fanPx);
    expect([...row].sort((a, b) => a - b).map((v, i, r) => (i ? v - r[i - 1] : FLOAT_TEXT.fanPx))).toEqual(
      row.map(() => FLOAT_TEXT.fanPx),
    );
    expect(fanOffset(FLOAT_TEXT.fan)).toBe(row[0]);
    expect(fanRise(FLOAT_TEXT.fan - 1)).toBe(0);
    expect(fanRise(FLOAT_TEXT.fan)).toBe(FLOAT_TEXT.rowPx);
  });

  it('crits stay up longer than hits and dodges', () => {
    expect(floatLife('crit')).toBe(FLOAT_TEXT.critLife);
    expect(floatLife('hit')).toBe(FLOAT_TEXT.life);
    expect(floatLife('miss')).toBe(FLOAT_TEXT.life);
  });

  it('rises linearly from its start height', () => {
    expect(floatHeight(2, 0)).toBe(2);
    expect(floatHeight(2, 1)).toBe(2 + FLOAT_TEXT.rise);
  });

  it('ends when the life is spent or the anchor is behind the camera', () => {
    expect(floatDone(0.5, 1, 0.5)).toBe(false);
    expect(floatDone(1, 1, 0.5)).toBe(true);
    expect(floatDone(0.1, 1, 1.01)).toBe(true);
    expect(floatDone(0.1, 1, 1)).toBe(false);
  });

  it('fades quadratically from opaque to clear, in 1/opacitySteps steps', () => {
    expect(floatOpacity(0, 1)).toBe(1);
    expect(floatOpacity(0.5, 1)).toBe(0.8);
    expect(floatOpacity(1, 1)).toBe(0);
    expect(floatOpacity(0.3, 1) * FLOAT_TEXT.opacitySteps).toBeCloseTo(
      Math.round(floatOpacity(0.3, 1) * FLOAT_TEXT.opacitySteps),
    );
  });

  it('places the label bottom-centre at the snapped screen point', () => {
    expect(floatTransform(90, 50)).toBe('translate(90px, 50px) translate(-50%, -100%)');
    expect(Math.abs(floatSnap(50.04) - 50.04)).toBeLessThanOrEqual(FLOAT_TEXT.posStepPx / 2);
  });

  it('rounds damage and marks crits', () => {
    expect(floatDamageText(12.6, 'hit')).toBe('13');
    expect(floatDamageText(12.6, 'crit')).toBe('13!');
  });
});

/** Element style that counts writes and remembers the last transform's x / y. */
class FakeStyle {
  writes = 0;
  x = Number.NaN;
  y = Number.NaN;
  last = '';
  set transform(v: string) {
    this.writes++;
    this.last = v;
    const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(v);
    this.x = Number(m?.[1]);
    this.y = Number(m?.[2]);
  }
  get transform(): string {
    return this.last;
  }
  set opacity(_v: string) {
    this.writes++;
  }
  get opacity(): string {
    return '';
  }
}

const fresh = (): FloatShown => ({ x: Number.NaN, y: Number.NaN, op: Number.NaN });

describe('float text style writes', () => {
  it('writes style only when the snapped position or opacity changes', () => {
    const style = new FakeStyle();
    const shown = fresh();
    floatShow(shown, style, 100, 50, 2, 0, 1);
    expect(style.writes).toBe(2);
    floatShow(shown, style, 100, 50, 2, 0, 1);
    floatShow(shown, style, 100.2, 50.1, 2, 0.001, 1);
    expect(style.writes).toBe(2);
    expect(style.transform).toBe(floatTransform(100 + fanOffset(2), 50));
  });

  it('cuts style writes per label-second at 60 fps from 120 to <= 40, position error <= 0.5 px', () => {
    const pxPerM = 16; // zoomed-out fight view, static camera
    const fps = 60;
    const labels = 60;
    let writes = 0;
    let maxErr = 0;
    for (let k = 0; k < labels; k++) {
      const slot = k % FLOAT_TEXT.fan;
      const dx = fanOffset(slot);
      const baseX = 400 + k * 7.3;
      const style = new FakeStyle();
      const shown = fresh();
      for (let f = 0; f < fps; f++) {
        const age = f / fps;
        const sy = 600.37 - floatHeight(0, age) * pxPerM;
        floatShow(shown, style, baseX, sy, slot, age, 1);
        maxErr = Math.max(maxErr, Math.abs(style.x - (baseX + dx)), Math.abs(style.y - sy));
      }
      writes += style.writes;
    }
    expect(writes / labels).toBeLessThanOrEqual(40);
    expect(maxErr).toBeLessThanOrEqual(0.5);
  });

  it('colours a hit by zombie type, one colour per type', () => {
    expect(FLOAT_TEXT.color.length).toBe(ZT.length);
    expect(floatColor(ZTYPE.fat)).toBe(FLOAT_TEXT.color[ZTYPE.fat]);
    expect(new Set(ZT.map((_, t) => floatColor(t))).size).toBe(ZT.length);
  });

  it('sizes a number by damage as a share of the type hp, clamped', () => {
    const t = ZTYPE.walker;
    const step = FLOAT_TEXT.scale.step;
    expect(Math.abs(floatScale(0, t) - FLOAT_TEXT.scale.min)).toBeLessThanOrEqual(step / 2);
    expect(floatScale(ZT[t].hp * FLOAT_TEXT.scale.fullFrac, t)).toBeCloseTo(FLOAT_TEXT.scale.max);
    expect(floatScale(ZT[t].hp * 10, t)).toBeCloseTo(FLOAT_TEXT.scale.max);
    expect(floatScale(ZT[t].hp * 0.2, t)).toBeGreaterThan(floatScale(ZT[t].hp * 0.1, t));
    expect(floatScale(ZT[ZTYPE.boss].dmg, ZTYPE.boss)).toBeLessThan(floatScale(ZT[t].hp * 0.2, t));
  });
});

const slot = (key: number, kind: FloatSlot['kind'], age: number, x: number, n: number): FloatSlot => ({
  live: true,
  key,
  kind,
  age,
  x,
  z: 0,
  slot: n,
});

describe('float text merging and spreading', () => {
  it('a hit event id carries the struck zombie id and type', () => {
    for (const t of Object.values(ZTYPE)) {
      expect(hitType(hitId(123456, t))).toBe(t);
      expect(hitTarget(hitId(123456, t))).toBe(123456);
    }
  });

  it('a hit adds to the young label of the same target and kind only', () => {
    const pool = [slot(7, 'hit', FLOAT_TEXT.merge, 0, 0), slot(8, 'hit', 0, 0, 1), slot(7, 'hit', 0, 0, 2)];
    expect(floatMergeInto(pool, 7, 'hit')).toBe(2);
    expect(floatMergeInto(pool, 7, 'crit')).toBe(-1);
    expect(floatMergeInto(pool, 9, 'hit')).toBe(-1);
    expect(floatMergeInto(pool, -1, 'hit')).toBe(-1);
    pool[2].live = false;
    expect(floatMergeInto(pool, 7, 'hit')).toBe(-1);
  });

  it('labels of different targets on one spot take different slots; far or dead ones free theirs', () => {
    const pool: FloatSlot[] = [];
    for (let k = 0; k < FLOAT_TEXT.fan + 2; k++) pool.push(slot(k, 'hit', 0, 0.1 * k, floatFreeSlot(pool, 0.1 * k, 0)));
    expect(new Set(pool.map((l) => l.slot)).size).toBe(pool.length);
    expect(floatFreeSlot(pool, FLOAT_TEXT.near * 3, 0)).toBe(0);
    pool[1].live = false;
    expect(floatFreeSlot(pool, 0, 0)).toBe(1);
  });
});
