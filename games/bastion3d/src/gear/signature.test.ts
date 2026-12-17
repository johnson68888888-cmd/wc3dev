// Six signature casts drive the same timers and damage used in a match.
import { expect, test } from 'vitest';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { ZTYPE } from '../data/zombies.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { bladeCast, meleeHeroHit } from '../heroes/blade-skills.ts';
import { ghoulStep } from '../heroes/ghouls.ts';
import { ironCast, ironStep } from '../heroes/iron-skills.ts';
import { lichCast, lichStep } from '../heroes/lich-skills.ts';
import { fieldSpeed, fieldStep } from '../heroes/relic-fields.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Gear, gearSlot } from './gear.ts';
import { heroKill } from './legend.ts';

function wear(leg: LegendKey): void {
  const g: Gear = { base: LEGEND[leg].base, q: 4, aff: [], lv: 8, leg };
  G.hero.items[gearSlot(g)] = g;
}
function enemy(x: number, z: number): number {
  const i = zSpawn(ZTYPE.walker, x, z, true);
  Z.mhp[i] = Z.hp[i] = 10000;
  zIndex();
  return i;
}
test('rift slows only inside the stomp for three seconds', () => {
  const { hero: s } = withHero('iron');
  wear('rift');
  ironCast('stomp', s, 1);
  expect(fieldSpeed(s.x, s.z, 1)).toBeCloseTo(0.6);
  expect(fieldSpeed(s.x + 30, s.z, 1)).toBe(1);
  fieldStep(3);
  expect(fieldSpeed(s.x, s.z, 1)).toBe(1);
});
test('resolve stomps once on expiry without spending mana', () => {
  const { hero: s } = withHero('iron');
  wear('resolve');
  const i = enemy(s.x + 1, s.z);
  const mana = G.hero.mp;
  G.hero.st.unbowed = 0.1;
  ironStep(0.1);
  const hp = Z.hp[i];
  expect(hp).toBeLessThan(10000);
  ironStep(0.1);
  expect(Z.hp[i]).toBe(hp);
  expect(G.hero.mp).toBe(mana);
});
test('cyclone extends the storm by 0.2 per kill up to two seconds', () => {
  const { hero: s } = withHero('blademaster');
  wear('cyclone');
  bladeCast('bladestorm', s, s.x, s.z, 1);
  const left = G.hero.st.bladestorm;
  const i = enemy(s.x + 1, s.z);
  heroKill(i);
  expect(G.hero.st.bladestorm).toBeCloseTo(left + 0.2);
  for (let j = 0; j < 15; j++) heroKill(i);
  expect(G.hero.st.bladestorm).toBeCloseTo(left + 2);
});
test('mirror echoes the break in place for sixty percent', () => {
  const { hero: s } = withHero('blademaster');
  wear('mirror');
  const i = enemy(s.x + 1, s.z);
  meleeHeroHit(i, 100, true);
  const hp = Z.hp[i];
  fieldStep(0.25);
  expect(hp - Z.hp[i]).toBeCloseTo(60);
  fieldStep(1);
  expect(hp - Z.hp[i]).toBeCloseTo(60);
});
test('marrow freezes nearby enemies for 0.6 when a ghoul expires', () => {
  const { hero: s } = withHero('lichking');
  wear('marrow');
  lichCast('raiseghoul', s, s.x, s.z, 1);
  const u = SOL.find((s) => s.ttl > 0);
  if (!u) throw Error('missing ghoul');
  const i = enemy(u.x + 0.5, u.z);
  u.ttl = 0.01;
  ghoulStep(0.05);
  expect(Z.stun[i]).toBeCloseTo(0.6);
});
test('drake leaves a four-second half-speed zone on breath', () => {
  const { hero: s } = withHero('lichking');
  wear('drake');
  enemy(s.x + 1, s.z);
  lichCast('frostwyrm', s, s.x, s.z, 1);
  for (let i = 0; i < 100 && !G.hero.fields.length; i++) lichStep(0.05);
  const f = G.hero.fields[0];
  expect(f.left).toBe(4);
  expect(fieldSpeed(f.x, f.z, 1)).toBe(0.5);
  fieldStep(4);
  expect(fieldSpeed(f.x, f.z, 1)).toBe(1);
});
