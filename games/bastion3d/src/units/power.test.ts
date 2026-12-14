// 战力 (power.ts): stats weigh in by data/power.ts, a soldier's comes from its own stats, the hero's grows with gear
// and skills, a gear piece's power is what it adds in its own slot and a swap's gain the hero's change; a zombie's
// comes from its live stats.
// design/heroes.md states the weights.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { POWER } from '../data/power.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { zombiePower } from '../zombies/zombie-breakdown.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { defPower, gearGain, gearPower, heroPower } from './power.ts';

const bow = (dmg: number): Gear => ({ base: 'bow', q: 0, lv: 1, aff: [{ k: 'dmg', v: dmg }] });

test('power rises with damage, health, armour, crit and range; snipers outweigh rangers', () => {
  const r = UDEF.ranger;
  const p = defPower(r);
  expect(p).toBeGreaterThan(0);
  for (const more of [{ dmg: r.dmg + 5 }, { hp: r.hp + 50 }, { armor: 5 }, { crit: 0.2 }, { range: r.range + 4 }])
    expect(defPower({ ...r, ...more })).toBeGreaterThan(p);
  expect(defPower(UDEF.sniper)).toBeGreaterThan(p);
});

test('gear power is what a piece adds in its slot; the gain is the hero change of swapping it in', () => {
  withHero();
  const base = heroPower();
  const weak = bow(4);
  const strong = bow(12);
  expect(gearPower(weak)).toBeGreaterThan(0);
  expect(gearGain(weak)).toBe(gearPower(weak));
  G.hero.items[0] = weak;
  heroRefresh();
  expect(heroPower()).toBe(base + gearPower(weak));
  expect(gearGain(weak)).toBe(0);
  expect(gearGain(strong)).toBeGreaterThan(0);
  expect(gearGain(bow(1))).toBeLessThan(0);
  expect(G.hero.items[0]).toBe(weak); // the probes put the slot back
  G.hero.skills.aura = 2;
  expect(heroPower()).toBe(base + gearPower(weak) + 2 * POWER.skill);
});

test('design/heroes.md states the power weights', () => {
  const md = readFileSync(new URL('../../design/heroes.md', import.meta.url), 'utf8').replace(/\n/g, '');
  const P = POWER;
  expect(md).toContain(
    `= ${P.dps} × 每秒持续输出（含暴击，每米射程 +${P.rangeAmp * 100}%）+ ${P.ehp} × 有效生命（扣掉护甲和闪避后的生命）+ ${P.spd} × 移速`,
  );
  expect(md).toContain(
    `每级已学技能 ${P.skill}、身上每件传奇或神器 ${P.legend}、每件套装件或带特效的商店装备 ${P.effect}`,
  );
});

test('a zombie has power from its live stats: a fat one outweighs a walker, more health means more power', () => {
  freshGame();
  const walker = zSpawn(ZTYPE.walker, 10, 10);
  const fat = zSpawn(ZTYPE.fat, 12, 10);
  const p = zombiePower(walker);
  expect(p).toBeGreaterThan(0);
  expect(zombiePower(fat)).toBeGreaterThan(p);
  Z.mhp[walker] *= 3;
  expect(zombiePower(walker)).toBeGreaterThan(p);
});
