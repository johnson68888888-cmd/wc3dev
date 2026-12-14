// The soul box: dropped like the blood blade, it devours other gear at an altar, inheriting one affix each at its
// quality's share, and awakens at max with its strongest inherited affix locked × lockMul.
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { SOULBOX as S } from '../data/growth.ts';
import { Q } from '../data/quality.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { awakened, type Gear, gearName, gearStats, rollGear, rollSoulbox } from './gear.ts';
import { lootRoll } from './loot.ts';

const box = (): Gear => G.hero.items[0] as Gear;
/** A hero at the altar carrying an empty box in slot 0. */
function ready(): ReturnType<typeof withHero> {
  const w = withHero();
  G.hero.items[0] = rollSoulbox(5, rngStream(1, 't'));
  return w;
}
/** Plain gear of quality q with one affix, damage v. */
const meal = (q: number, v: number): Gear => ({ base: 'ring', q, lv: 5, aff: [{ k: 'dmg', v }] });

test('chiefs and mid bosses drop the soul box now and then, empty', () => {
  freshGame();
  let g: Gear | undefined;
  for (let n = 0; n < 300; n++) {
    lootRoll('chief', 0, 0);
    g ??= G.loot.drops.find((d) => d.gear.ate)?.gear;
    G.loot.drops.length = 0;
  }
  if (!g) throw new Error('no soul box dropped');
  expect(g.base).toBe(S.base);
  expect(g.ate).toEqual([]);
  expect(gearName(g)).toBe(`${S.name}（${g.lv} 级）`);
});

test('devouring takes one affix at the quality share and removes the meal', () => {
  ready();
  const before = gearStats(box()).dmg;
  G.hero.items[1] = meal(Q.green, 10);
  expect(command({ t: 'devour', slot: 1 })).toBe('');
  expect(G.hero.items[1]).toBeNull();
  expect(box().ate).toEqual([{ k: 'dmg', v: 10 * S.share[Q.green] }]);
  expect(gearStats(box()).dmg).toBe(before + 10 * S.share[Q.green]);
});

test('the last meal awakens the box and locks its strongest affix', () => {
  ready();
  const vals = [4, 12, 6, 8].slice(0, S.max);
  for (const v of vals) {
    G.hero.items[1] = meal(Q.purple, v);
    expect(command({ t: 'devour', slot: 1 })).toBe('');
  }
  expect(awakened(box())).toBe(true);
  expect(box().lock).toBe(1);
  expect(gearName(box()).startsWith('觉醒·')).toBe(true);
  G.hero.items[1] = meal(Q.purple, 5);
  expect(command({ t: 'devour', slot: 1 })).toBe(`noBox:${S.name}`);
});

test('no box, cursed or growth gear, or away from the altar: refused', () => {
  const { hero } = withHero();
  G.hero.items[1] = meal(Q.blue, 5);
  expect(command({ t: 'devour', slot: 1 })).toBe(`noBox:${S.name}`);
  G.hero.items[0] = rollSoulbox(5, rngStream(2, 't'));
  G.hero.items[2] = { ...rollGear(Q.purple, 5, rngStream(3, 't')), curse: 'thirst' };
  expect(command({ t: 'devour', slot: 2 })).toBe('cursedEat');
  G.hero.items[3] = rollSoulbox(5, rngStream(4, 't'));
  expect(command({ t: 'devour', slot: 3 })).toBe('noEat');
  hero.x += 40;
  expect(command({ t: 'devour', slot: 1 })).toBe('nearAltar');
});
