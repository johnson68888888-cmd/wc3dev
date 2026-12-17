// Every hero has a full promotion panel in all six slots. Universal effects survive an imprint.
import { expect, test } from 'vitest';
import { GEAR } from '../data/affixes.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { LEGEND, LEGEND_KEYS } from '../data/legend.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { type Gear, gearStats } from './gear.ts';
import { candidates } from './promote.ts';

test.each(HERO_KINDS)('%s has three distinct same-slot offers in every position', (kind) => {
  withHero(HEROES[kind].unit);
  for (const base of ['bow', 'shield', 'helm', 'mail', 'boots', 'ring'] as const) {
    const choices = candidates({ base, q: 3, lv: 6, aff: [] });
    expect(new Set(choices).size).toBe(3);
    for (const k of choices) expect(GEAR[LEGEND[k].base].slot).toBe(GEAR[base].slot);
  }
});
test('common legends apply both bonuses, including attack interval conversion', () => {
  withHero();
  for (const leg of LEGEND_KEYS) {
    const spec = LEGEND[leg];
    if (!('one' in spec)) continue;
    const g: Gear = { base: spec.base, q: 4, lv: 8, aff: [], leg };
    const b = gearStats(g);
    expect(b[spec.one]).toBeCloseTo(spec.v);
    expect(b[spec.two]).toBeCloseTo(spec.two === 'rate' ? 1 - spec.w : spec.w);
  }
});
