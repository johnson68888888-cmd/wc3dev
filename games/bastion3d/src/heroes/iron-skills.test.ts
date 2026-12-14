// Iron guard rules: stomp, shield wall and unbowed (taunts), the mending aura, cleave on melee hits, its talents.
import { hypot } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { HERO, HEROES } from '../data/hero.ts';
import { IRON_TALENTS, SKILL, SKILL_KEYS, type SkillKey, type TalentDef } from '../data/skills.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, freeNearFp, runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { P } from '../units/projectiles.ts';
import { type Soldier, uDamage } from '../units/units.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';

const iron = (): Soldier => withHero(HEROES.iron.unit).hero;
const ironPick = (tier: number, pick: number): TalentDef => IRON_TALENTS[tier].picks[pick];

/** Whether this step's events hold a cast event of skill `key`. */
function castSeen(key: SkillKey): boolean {
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.heroCast && EV.id[i] === SKILL_KEYS.indexOf(key)) return true;
  return false;
}

/** Hp hero s loses to a blow of dmg (armor applies), restored after. */
function lossOf(s: Soldier, dmg: number): number {
  const hp0 = s.def.hp;
  s.hp = hp0;
  uDamage(s, dmg, 'chaos');
  const lost = hp0 - s.hp;
  s.hp = hp0;
  return lost;
}

test('the altar summons the iron guard; its kind picks its skills and talents', () => {
  iron();
  expect(G.hero.kind).toBe('iron');
  expect(G.hero.talents).toHaveLength(IRON_TALENTS.length);
  expect(command({ t: 'learn', skill: 'pierce' })).not.toBe('');
  expect(command({ t: 'learn', skill: 'stomp' })).toBe('');
});

test('stomp damages and stuns zombies around the hero (not the boss), emits a cast, then waits its cooldown', () => {
  const hero = iron();
  const S = SKILL.stomp;
  command({ t: 'learn', skill: 'stomp' });
  const z = dummy(hero.x + S.r[0] - 1, hero.z);
  const boss = dummy(hero.x - 3, hero.z, ZTYPE.boss);
  const far = dummy(hero.x + S.r[0] + 6, hero.z);
  expect(command({ t: 'cast', skill: 'stomp', x: 0, z: 0 })).toBe('');
  expect(castSeen('stomp')).toBe(true);
  expect(Z.mhp[z] - Z.hp[z]).toBe(S.dmg[0]);
  expect(Z.stun[z]).toBe(S.stun[0]);
  expect(Z.stun[boss]).toBe(0);
  expect(Z.hp[far]).toBe(Z.mhp[far]);
  expect(command({ t: 'cast', skill: 'stomp', x: 0, z: 0 })).toBe('skillCd');
  expect(G.hero.cd.stomp).toBe(S.cd[0]);
});

test('shield wall: the hero takes less for its duration; zombies near it (not the boss) go for it', () => {
  const hero = iron();
  const B = SKILL.bulwark;
  command({ t: 'learn', skill: 'bulwark' });
  const base = lossOf(hero, 100);
  const z = dummy(hero.x + B.r - 2, hero.z);
  const boss = dummy(hero.x - 3, hero.z, ZTYPE.boss);
  const far = dummy(hero.x + B.r + 5, hero.z);
  expect(command({ t: 'cast', skill: 'bulwark', x: 0, z: 0 })).toBe('');
  expect(castSeen('bulwark')).toBe(true);
  expect(lossOf(hero, 100)).toBeCloseTo(base * B.take[0]);
  expect(Z.tgt[z]).toBe(hero.slot);
  expect(Z.tgt[boss]).not.toBe(hero.slot);
  expect(Z.tgt[far]).not.toBe(hero.slot);
  runSim(B.dur[0] + 0.1);
  expect(G.hero.st.bulwark).toBe(0);
  expect(lossOf(hero, 100)).toBeCloseTo(base);
});

test('unbowed is learnt at its level: the hero takes no damage for its duration and taunts in its radius', () => {
  const hero = iron();
  const U = SKILL.unbowed;
  toLevel(U.learnAt[0]);
  expect(G.hero.skills.unbowed).toBe(1);
  const z = dummy(hero.x + U.r - 2, hero.z);
  const far = dummy(hero.x + U.r + 5, hero.z);
  expect(command({ t: 'cast', skill: 'unbowed', x: 0, z: 0 })).toBe('');
  expect(castSeen('unbowed')).toBe(true);
  expect(lossOf(hero, 100)).toBe(0);
  expect(Z.tgt[z]).toBe(hero.slot);
  expect(Z.tgt[far]).not.toBe(hero.slot);
  runSim(U.dur[0] + 0.1);
  expect(G.hero.st.unbowed).toBe(0);
  expect(lossOf(hero, 100)).toBeGreaterThan(0);
});

test('mending aura heals finished buildings near the hero up to full; 匠心 widens it', () => {
  const { hero, shop } = withHero(HEROES.iron.unit);
  const M = SKILL.mend;
  const widen = ironPick(2, 0).auraR ?? 0;
  const outer = placeBuilding('house', ...freeNearFp('house', hero.x + M.r + widen / 2, hero.z), true);
  command({ t: 'learn', skill: 'mend' });
  shop.hp = shop.mhp - 100;
  outer.hp = outer.mhp - 100;
  runSim(1);
  const d = hypot(outer.x - G.hero.x, outer.z - G.hero.z);
  expect(d).toBeGreaterThan(M.r);
  expect(d).toBeLessThan(M.r + widen);
  expect(shop.hp).toBeCloseTo(shop.mhp - 100 + M.hps[0], 0);
  expect(outer.hp).toBe(outer.mhp - 100);
  shop.hp = shop.mhp - 1;
  runSim(1);
  expect(shop.hp).toBe(shop.mhp);
  toLevel(HERO.maxLevel);
  command({ t: 'talent', tier: 2, pick: 0 });
  runSim(1);
  expect(outer.hp).toBeGreaterThan(outer.mhp - 100);
});

/** Iron hero (setup run first) with cleave learnt, a target in reach and zombies beside it and beyond the cleave;
 *  runs until the first blow lands. */
function firstBlow(setup?: () => void): { hero: Soldier; side: number; far: number } {
  const hero = iron();
  setup?.();
  command({ t: 'learn', skill: 'cleave' });
  const t = Z.id[dummy(hero.x + 1.2, hero.z, ZTYPE.walker)];
  const side = Z.id[dummy(hero.x + 1.2, hero.z + SKILL.cleave.r - 0.5, ZTYPE.walker)];
  const far = Z.id[dummy(hero.x + 1.2, hero.z - SKILL.cleave.r - 4, ZTYPE.walker)];
  const row = (id: number): number => zRowOf(id, 0);
  expect(runSim(5, () => Z.hp[row(t)] < Z.mhp[row(t)])).toBe(true);
  return { hero, side: row(side), far: row(far) };
}

test('cleave: a melee blow lands at once (no projectile) and hurts zombies beside its target by pct', () => {
  const { hero, side, far } = firstBlow();
  for (let i = 0; i < P.n; i++) expect(P.own[i]).not.toBe(hero.slot);
  expect(Z.mhp[side] - Z.hp[side]).toBeCloseTo(hero.def.dmg * SKILL.cleave.pct[0], 1);
  expect(Z.hp[far]).toBe(Z.mhp[far]);
});

test('talent 余震 multiplies stomp damage', () => {
  const hero = iron();
  toLevel(HERO.maxLevel);
  command({ t: 'learn', skill: 'stomp' });
  command({ t: 'talent', tier: 1, pick: 0 });
  const z = dummy(hero.x + 2, hero.z);
  command({ t: 'cast', skill: 'stomp', x: 0, z: 0 });
  expect(Z.mhp[z] - Z.hp[z]).toBeCloseTo(SKILL.stomp.dmg[0] * (ironPick(1, 0).amp?.stomp ?? 1));
});

test('talent 裂甲 multiplies cleave damage', () => {
  const { hero, side } = firstBlow(() => {
    toLevel(HERO.maxLevel);
    command({ t: 'talent', tier: 1, pick: 1 });
  });
  const amp = ironPick(1, 1).amp?.cleave ?? 1;
  expect(Z.mhp[side] - Z.hp[side]).toBeCloseTo(hero.def.dmg * SKILL.cleave.pct[0] * amp, 1);
});

test('talent 坚守 multiplies skill cooldowns', () => {
  iron();
  toLevel(HERO.maxLevel);
  command({ t: 'learn', skill: 'stomp' });
  command({ t: 'talent', tier: 3, pick: 0 });
  command({ t: 'cast', skill: 'stomp', x: 0, z: 0 });
  expect(G.hero.cd.stomp).toBeCloseTo(SKILL.stomp.cd[0] * (ironPick(3, 0).cdMul ?? 1));
});

test.each([
  [0, 0, 'hp'],
  [0, 1, 'armor'],
  [2, 1, 'rate'],
  [3, 1, 'dmg'],
] as const)('stat talent tier %i pick %i changes %s', (tier, pick, stat) => {
  const hero = iron();
  toLevel(HERO.maxLevel);
  const before = hero.def[stat] ?? 0;
  expect(command({ t: 'talent', tier, pick })).toBe('');
  const v = ironPick(tier, pick)[stat] ?? 0;
  expect(hero.def[stat]).toBeCloseTo(stat === 'rate' ? before * v : before + v);
});
