// Hero skill rules: a point per level, learning gated by hero level, the ultimate learnt by level, talents, casts
// with cooldowns (pierce line, flare patch, dawn burst), aura and crit passives; saves keep it all.
import { expect, test } from 'vitest';
import { critChance } from './combat-stats.ts';
import { command } from './commands.ts';
import { dmgMul } from './data/damage.ts';
import { HERO, HERO_KINDS, HEROES } from './data/hero.ts';
import { SKILL, SKILL_KEYS, TALENTS } from './data/skills.ts';
import { BURN } from './data/status.ts';
import { UDEF } from './data/units.ts';
import { ZRANK, ZT, ZTYPE } from './data/zombies.ts';
import { detectUpdate } from './detect.ts';
import { G } from './game-state.ts';
import { heroUnit } from './hero.ts';
import { auraRate, skillPoints } from './hero-skills.ts';
import { loadGame, saveGame } from './save.ts';
import { dummy, runSim, toLevel, withHero } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { Z, zRowOf } from './zombies.ts';

test('every skill belongs to one hero kind; each kind has one ultimate, among its skills', () => {
  const owned = HERO_KINDS.flatMap((k) => HEROES[k].skills);
  expect([...owned].sort()).toEqual([...SKILL_KEYS].sort());
  for (const k of HERO_KINDS) {
    const { skills, ult } = HEROES[k];
    expect(skills.filter((s) => 'ult' in SKILL[s])).toEqual([ult]);
  }
});

test('one skill point per level; skill level k + 1 needs hero level learnAt[k]; the ultimate costs no point', () => {
  withHero();
  expect(skillPoints()).toBe(1);
  expect(command({ t: 'learn', skill: 'pierce' })).toBe('');
  expect(command({ t: 'learn', skill: 'aura' })).toBe('noPoints');
  toLevel(2);
  expect(command({ t: 'learn', skill: 'pierce' })).toBe(`needLv:${SKILL.pierce.learnAt[1]}`);
  expect(command({ t: 'learn', skill: 'aura' })).toBe('');
  expect(command({ t: 'learn', skill: 'dawn' })).toBe(`ultAt:${SKILL.dawn.learnAt[0]}`);
  expect(command({ t: 'learn', skill: 'nope' as 'aura' })).toBe('noSkill');
  toLevel(HERO.maxLevel);
  for (let k = 0; k < 4; k++) command({ t: 'learn', skill: 'pierce' });
  expect(G.hero.skills.pierce).toBe(SKILL.pierce.learnAt.length);
  expect(command({ t: 'learn', skill: 'pierce' })).toBe('skillMax');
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
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 5, z: hero.z })).toBe('notLearned');
  command({ t: 'learn', skill: 'pierce' });
  const on = [dummy(hero.x + 4, hero.z), dummy(hero.x + SKILL.pierce.len - 1, hero.z)];
  const off = [dummy(hero.x + 6, hero.z + 6), dummy(hero.x - 5, hero.z)];
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('');
  for (const i of on) expect(Z.mhp[i] - Z.hp[i]).toBe(SKILL.pierce.dmg[0]);
  for (const i of off) expect(Z.hp[i]).toBe(Z.mhp[i]);
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('skillCd');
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
  expect(command({ t: 'cast', skill: 'flare', x: hero.x + F.range + 2, z: hero.z })).toBe('tooFar');
  const x = hero.x + 10;
  const id = Z.id[dummy(x, hero.z + 8)];
  expect(command({ t: 'cast', skill: 'flare', x, z: hero.z + 8 })).toBe('');
  runSim(0.2);
  expect(Z.slow[zRowOf(id, 0)]).toBeGreaterThan(0);
  runSim(F.dur + 1);
  const i = zRowOf(id, 0);
  // the patch also sets zombies alight (zombie-burn.test.ts): its own damage plus at most the burn it left
  const burnMax = BURN.dps * (F.dur + BURN.dur) * dmgMul(BURN.atk, ZT[ZTYPE.fat].armorType);
  expect(Z.mhp[i] - Z.hp[i]).toBeGreaterThanOrEqual(F.dps[0] * F.dur - 1e-6);
  expect(Z.mhp[i] - Z.hp[i]).toBeLessThanOrEqual(F.dps[0] * F.dur + burnMax);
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
  expect(command({ t: 'talent', tier: 0, pick: 0 })).toBe(`needLv:${t0.at}`);
  toLevel(HERO.maxLevel);
  expect(command({ t: 'talent', tier: 0, pick: 0 })).toBe('');
  expect(hero.def.hp).toBe(UDEF.hero.hp + (HERO.maxLevel - 1) * HERO.perLevel.hp + (t0.picks[0].hp ?? 0));
  expect(command({ t: 'talent', tier: 0, pick: 1 })).toBe('talentDone');
  expect(command({ t: 'talent', tier: 9, pick: 0 })).toBe('noTalent');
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

test('autocast: toggles only learnt active skills of this hero; every active skill has a rule', () => {
  withHero();
  expect(command({ t: 'autocast', skill: 'pierce' })).toBe('notLearned');
  expect(command({ t: 'autocast', skill: 'aura' })).toBe('passive');
  expect(command({ t: 'autocast', skill: 'stomp' })).toBe('noSkill');
  command({ t: 'learn', skill: 'pierce' });
  expect(command({ t: 'autocast', skill: 'pierce' })).toBe('');
  expect(G.hero.auto.pierce).toBe(true);
  expect(command({ t: 'autocast', skill: 'pierce' })).toBe('');
  expect(G.hero.auto.pierce).toBe(false);
  for (const k of SKILL_KEYS) {
    const d = SKILL[k];
    expect('auto' in d, k).toBe(d.use !== 'passive');
  }
  expect(SKILL.flare.auto.r).toBeLessThanOrEqual(SKILL.flare.range);
});

test('autocast on: a ready skill casts at the nearest zombie in its rule range; off: never', () => {
  for (const on of [true, false]) {
    const { hero } = withHero();
    for (const u of SOL) if (u !== hero) u.alive = false;
    hero.def = { ...hero.def, dmg: 0 };
    command({ t: 'learn', skill: 'pierce' });
    if (on) command({ t: 'autocast', skill: 'pierce' });
    const i = dummy(hero.x + 6, hero.z);
    runSim(0.1);
    expect(G.hero.cd.pierce > 0, `on=${on}`).toBe(on);
    expect(Z.mhp[i] - Z.hp[i]).toBe(on ? SKILL.pierce.dmg[0] : 0);
  }
});

test('autocast dawn fires on a hurt soldier near the hero with no zombies, not on a healthy one', () => {
  const { hero } = withHero();
  toLevel(SKILL.dawn.learnAt[0]);
  command({ t: 'autocast', skill: 'dawn' });
  const friend = uSpawn('ranger', hero.x + 2, hero.z);
  runSim(0.1);
  expect(G.hero.cd.dawn).toBe(0);
  friend.hp = friend.def.hp * SKILL.dawn.auto.hurt - 1;
  runSim(0.1);
  expect(G.hero.cd.dawn).toBeGreaterThan(0);
});

test('autocast ignores an undetected shade: no cast, no aim; a plain zombie beside it is the target', () => {
  const { hero } = withHero();
  for (const u of SOL) if (u !== hero) u.alive = false;
  hero.def = { ...hero.def, dmg: 0 };
  hero.x = hero.z = 60;
  command({ t: 'learn', skill: 'pierce' });
  command({ t: 'autocast', skill: 'pierce' });
  detectUpdate();
  const shade = dummy(hero.x + 6, hero.z);
  Z.rank[shade] = ZRANK.shade;
  runSim(0.1);
  expect(G.hero.cd.pierce).toBe(0);
  expect(Z.hp[shade]).toBe(Z.mhp[shade]);
  const plain = dummy(hero.x, hero.z + 8);
  runSim(0.1);
  expect(G.hero.cd.pierce).toBeGreaterThan(0);
  expect(Z.mhp[plain] - Z.hp[plain]).toBe(SKILL.pierce.dmg[0]);
  expect(Z.hp[shade]).toBe(Z.mhp[shade]);
});
