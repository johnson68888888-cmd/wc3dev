// Event effect recipes: camera shake only near the view, and falling trees shake less than falling big buildings.
import { describe, expect, it } from 'vitest';
import { EVENT_FX, type FxRecipe } from '../data/event-fx.ts';

/** Shakes felt anywhere (wave horn, boss slam / roar, champion roar, dawn burst, camp-centre fall): no `seenR`. */
const GLOBAL = new Set(['waveStart', 'bossImpact', 'bossRoar', 'dawnCast', 'champion', 'ccFall']);

describe('event fx shake', () => {
  it('every local shake recipe has seenR', () => {
    for (const [name, r] of Object.entries(EVENT_FX)) {
      const fx: FxRecipe = r;
      if (fx.shake && !GLOBAL.has(name)) expect(fx.seenR, name).toBeGreaterThan(0);
    }
  });

  it('tree landing shakes less than a big ruin, and less than a ruin', () => {
    expect(EVENT_FX.treeLand.shake).toBeGreaterThan(0);
    expect(EVENT_FX.treeLand.shake).toBeLessThan(EVENT_FX.bigRuin.shake);
    expect(EVENT_FX.treeLand.shake).toBeLessThan(EVENT_FX.ruin.shake);
  });
});
