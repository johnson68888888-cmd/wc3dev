// Hero skill rules: a point per level, learning gated by hero level, the ultimate learnt by level, talents, casts
// with cooldowns (pierce line, flare patch, dawn burst), aura and crit passives; saves keep it all.
import { expect, test } from 'vitest';
import { critChance } from './combat-stats.ts';
import { command } from './commands.ts';
import { HERO, HERO_KINDS, HEROES } from './data/hero.ts';
import { SKILL, SKILL_KEYS, TALENTS } from './data/skills.ts';
import { UDEF } from './data/units.ts';
import { ZTYPE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { heroUnit } from './hero.ts';
import { auraRate, skillPoints } from './hero-skills.ts';
import { loadGame, saveGame } from './save.ts';
import { runSim, withHero } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { Z, type ZType, zIndex, zRowOf, zSpawn } from './zombies.ts';

test('every skill belongs to one hero kind; each kind has one ultimate, among its skills', () => {
  const owned = HERO_KINDS.flatMap((k) => HEROES[k].skills);
  expect([...owned].sort()).toEqual([...SKILL_KEYS].sort());
  for (const k of HERO_KINDS) {
    const { skills, ult } = HEROES[k];
    expect(skills.filter((s) => 'ult' in SKILL[s])).toEqual([ult]);
  }
});

/** Raises the hero to level lv (xp from the table) and lets the sim apply it. */
function toLevel(lv: number): void {
  G.hero.xp = lv > 1 ? HERO.xpTo[lv - 2] : 0;
  runSim(0.1);
  expect(G.hero.level).toBe(lv);
}

/** An awake zombie at (x, z) too tough to die in the test, indexed for queries; its row. */
function dummy(x: number, z: number, type: ZType = ZTYPE.fat): number {
  const i = zSpawn(type, x, z, true);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  return i;
}

test('one skill point per level; skill level k + 1 needs hero level learnAt[k]; the ultimate costs no point', () => {
  withHero();
  expect(skillPoints()).toBe(1);
  expect(command({ t: 'learn', skill: 'pierce' })).toBe('');
  expect(command({ t: 'learn', skill: 'aura' })).toBe('没有技能点');
  toLevel(2);
  expect(command({ t: 'learn', skill: 'pierce' })).toBe(`英雄需要 ${SKILL.pierce.learnAt[1]} 级`);
  expect(command({ t: 'learn', skill: 'aura' })).toBe('');
  expect(command({ t: 'learn', skill: 'dawn' })).toBe(`${SKILL.dawn.learnAt[0]} 级时自动领悟`);
  expect(command({ t: 'learn', skill: 'nope' as 'aura' })).toBe('没有这个技能');
  toLevel(HERO.maxLevel);
  for (let k = 0; k < 4; k++) command({ t: 'learn', skill: 'pierce' });
  expect(G.hero.skills.pierce).toBe(SKILL.pierce.learnAt.length);
  expect(command({ t: 'learn', skill: 'pierce' })).toBe('技能已满级');
});

test('the ultimate is learnt by itself at its levels, only while the hero lives', () => {
  withHero();
  toLevel(SKILL.dawn.learnAt[0] - 1);
  expect(G.hero.skills.dawn).toBe(0);
  toLevel(SKILL.dawn.learnAt[0]);
  expect(G.hero.skills.dawn).toBe(1);
  toLevel(SKILL.dawn.learnAt[1]);
  expect(G.hero.skills.dawn).toBe(2);
  expect(skillPoints()).toBe(SKILL.dawn.learnAt[1]);
});

test('pierce hits every zombie on its line and none beside it, then waits its cooldown', () => {
  const { hero } = withHero();
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 5, z: hero.z })).toBe('尚未学会');
  command({ t: 'learn', skill: 'pierce' });
  const on = [dummy(hero.x + 4, hero.z), dummy(hero.x + SKILL.pierce.len - 1, hero.z)];
  const off = [dummy(hero.x + 6, hero.z + 6), dummy(hero.x - 5, hero.z)];
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('');
  for (const i of on) expect(Z.mhp[i] - Z.hp[i]).toBe(SKILL.pierce.dmg[0]);
  for (const i of off) expect(Z.hp[i]).toBe(Z.mhp[i]);
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('技能冷却中');
  runSim(SKILL.pierce.cd[0] + 0.1);
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('');
});

test('flare: within range only; burns dps × dur in total and slows the zombies in it', () => {
  const { hero } = withHero();
  command({ t: 'learn', skill: 'flare' });
  const F = SKILL.flare;
  // only the flare hurts the target: the other soldiers are gone and the hero's arrows do nothing
  for (const u of SOL) if (u !== hero) u.alive = false;
  hero.def = { ...hero.def, dmg: 0 };
  expect(command({ t: 'cast', skill: 'flare', x: hero.x + F.range + 2, z: hero.z })).toBe('距离太远');
  const x = hero.x + 10;
  const id = Z.id[dummy(x, hero.z + 8)];
  expect(command({ t: 'cast', skill: 'flare', x, z: hero.z + 8 })).toBe('');
  runSim(0.2);
  expect(Z.slow[zRowOf(id, 0)]).toBeGreaterThan(0);
  runSim(F.dur + 1);
  const i = zRowOf(id, 0);
  expect(Z.mhp[i] - Z.hp[i]).toBeCloseTo(F.dps[0] * F.dur);
  expect(G.hero.zones).toEqual([]);
});

test('dawn damages and stuns zombies around the hero (not the boss), and heals soldiers there', () => {
  const { hero } = withHero();
  toLevel(SKILL.dawn.learnAt[0]);
  const D = SKILL.dawn;
  const z = dummy(hero.x + 5, hero.z);
  const boss = dummy(hero.x - 5, hero.z, ZTYPE.boss);
  const far = dummy(hero.x + D.r + 6, hero.z);
  const friend = uSpawn('ranger', hero.x + 2, hero.z);
  friend.hp = 1;
  expect(command({ t: 'cast', skill: 'dawn', x: 0, z: 0 })).toBe('');
  expect(Z.mhp[z] - Z.hp[z]).toBe(D.dmg[0]);
  expect(Z.stun[z]).toBe(D.stun);
  expect(Z.stun[boss]).toBe(0);
  expect(Z.hp[far]).toBe(Z.mhp[far]);
  expect(friend.hp).toBe(Math.min(friend.def.hp, 1 + D.heal[0]));
  const x0 = Z.x[z];
  runSim(D.stun - 0.3);
  expect(Math.abs(Z.x[zRowOf(Z.id[z], z)] - x0)).toBeLessThan(0.3);
  expect(G.hero.cd.dawn).toBeCloseTo(D.cd[0] - (D.stun - 0.3), 1);
});

test('aura shortens shots near the living hero; instinct adds to the crit odds', () => {
  const { hero } = withHero();
  const near = uSpawn('ranger', hero.x + 3, hero.z);
  const far = uSpawn('ranger', hero.x + SKILL.aura.r + 10, hero.z);
  expect(auraRate(near)).toBe(1);
  command({ t: 'learn', skill: 'aura' });
  expect(auraRate(near)).toBe(SKILL.aura.rate[0]);
  expect(auraRate(far)).toBe(1);
  toLevel(2);
  command({ t: 'learn', skill: 'instinct' });
  expect(critChance(hero.def)).toBeCloseTo((UDEF.hero.crit ?? 0) + SKILL.instinct.chance[0]);
  expect(critChance(near.def)).toBe(0);
});

test('talents: one pick per tier from its level; stats and skill changes apply', () => {
  const { hero } = withHero();
  const [t0, , t2, t3] = TALENTS;
  expect(command({ t: 'talent', tier: 0, pick: 0 })).toBe(`英雄需要 ${t0.at} 级`);
  toLevel(HERO.maxLevel);
  expect(command({ t: 'talent', tier: 0, pick: 0 })).toBe('');
  expect(hero.def.hp).toBe(UDEF.hero.hp + (HERO.maxLevel - 1) * HERO.perLevel.hp + (t0.picks[0].hp ?? 0));
  expect(command({ t: 'talent', tier: 0, pick: 1 })).toBe('这一层天赋已选');
  expect(command({ t: 'talent', tier: 9, pick: 0 })).toBe('没有这个天赋');
  command({ t: 'learn', skill: 'aura' });
  const edge = uSpawn('ranger', hero.x + SKILL.aura.r + 2, hero.z);
  expect(auraRate(edge)).toBe(1);
  command({ t: 'talent', tier: 2, pick: 0 });
  expect(auraRate(edge)).toBe(SKILL.aura.rate[0]);
  command({ t: 'talent', tier: 3, pick: 0 });
  command({ t: 'cast', skill: 'dawn', x: 0, z: 0 });
  expect(G.hero.cd.dawn).toBeCloseTo(SKILL.dawn.cd[1] * (t3.picks[0].cdMul ?? 1));
  expect(t2.picks[0].auraR).toBeGreaterThan(0);
});

test('a save keeps skills, cooldowns, talents and burning patches', () => {
  const { hero } = withHero();
  toLevel(TALENTS[0].at);
  command({ t: 'learn', skill: 'flare' });
  command({ t: 'talent', tier: 0, pick: 1 });
  command({ t: 'cast', skill: 'flare', x: hero.x + 5, z: hero.z });
  const s = saveGame();
  const hero0 = structuredClone(G.hero);
  const def = { ...hero.def };
  loadGame(s);
  expect(G.hero).toEqual(hero0);
  expect(heroUnit()?.def).toEqual(def);
  expect(SOL.some((u) => u.alive && u.def.hero)).toBe(true);
});
