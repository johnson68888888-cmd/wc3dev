// Blademaster skills (windwalk, dash, critstrike, bloodlust, bladestorm) and transformative WC3 talent perks.
import { expect, test } from 'vitest';
import { HERO, HEROES } from '../data/hero.ts';
import { BLADE_TALENTS, PERK_VAL, SKILL } from '../data/skills.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { critChance, rollShot } from '../units/combat-stats.ts';
import { type Soldier, uDamage, uSpawn } from '../units/units.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { auraRate } from './hero-skills.ts';

const blade = (): Soldier => withHero(HEROES.blademaster.unit).hero;

test('altar summons blademaster with its own skills, talents, and passive crit/bloodlust', () => {
  const hero = blade();
  expect(G.hero.kind).toBe('blademaster');
  expect(G.hero.talents).toHaveLength(BLADE_TALENTS.length);
  expect(command({ t: 'learn', skill: 'pierce' })).not.toBe('');
  expect(command({ t: 'learn', skill: 'critstrike' })).toBe('');
  expect(critChance(hero.def, hero)).toBeCloseTo((hero.def.crit ?? 0) + SKILL.critstrike.chance[0]);
  toLevel(2);
  expect(command({ t: 'learn', skill: 'bloodlust' })).toBe('');
  const ally = uSpawn('ranger', hero.x + 3, hero.z);
  expect(auraRate(ally)).toBe(SKILL.bloodlust.rate[0]);
});

test('windwalk stealths hero, guarantees super-crit on next melee hit and breaks stealth with AoE', () => {
  const hero = blade();
  command({ t: 'learn', skill: 'windwalk' });
  const target = Z.id[dummy(hero.x + 1.2, hero.z, ZTYPE.fat)];
  const beside = Z.id[dummy(hero.x + 1.2, hero.z + 2.5, ZTYPE.fat)];
  expect(command({ t: 'cast', skill: 'windwalk', x: 0, z: 0 })).toBe('');
  expect(G.hero.st.windwalk).toBeCloseTo(SKILL.windwalk.dur);
  const r = rollShot(hero);
  expect(r.crit).toBe(true);
  expect(r.dmg).toBeCloseTo(hero.def.dmg * SKILL.windwalk.mul[0]);
  runSim(1.2, () => G.hero.st.windwalk === 0);
  expect(G.hero.st.windwalk).toBe(0);
  const ti = zRowOf(target, 0);
  const bi = zRowOf(beside, 0);
  expect(Z.hp[ti]).toBeLessThan(Z.mhp[ti]);
  expect(Z.hp[bi]).toBeLessThan(Z.mhp[bi]);
});

test('dash slashes along the line, moves hero, refunds cd per kill and halves cd on >= 4 kills with perk', () => {
  const hero = blade();
  toLevel(HERO.maxLevel);
  command({ t: 'learn', skill: 'dash' });
  command({ t: 'talent', tier: 1, pick: 0 }); // 连斩: dashReset
  const x0 = hero.x;
  for (let k = 1; k <= PERK_VAL.dashReset; k++) {
    const zi = dummy(x0 + k * 2, hero.z, ZTYPE.walker);
    Z.hp[zi] = 40;
  }
  expect(command({ t: 'cast', skill: 'dash', x: x0 + 10, z: hero.z })).toBe('');
  expect(hero.x).toBeGreaterThan(x0 + 5);
  expect(G.hero.cd.dash).toBeCloseTo(SKILL.dash.cd[0] * 0.5, 4);
  expect(G.hero.cd.dash).toBeGreaterThanOrEqual(2.5);
});

test('bladestorm grants invulnerability and shreds zombies around the hero', () => {
  const hero = blade();
  toLevel(SKILL.bladestorm.learnAt[0]);
  const z = Z.id[dummy(hero.x + 3, hero.z, ZTYPE.fat)];
  expect(command({ t: 'cast', skill: 'bladestorm', x: 0, z: 0 })).toBe('');
  expect(G.hero.st.bladestorm).toBeGreaterThan(0);
  const hp0 = hero.hp;
  uDamage(hero, 500, 'chaos');
  expect(hero.hp).toBe(hp0);
  runSim(1);
  expect(Z.hp[zRowOf(z, 0)]).toBeLessThan(Z.mhp[zRowOf(z, 0)] - SKILL.bladestorm.dmg[0] * 2);
});

test('transformative perks: watcher meteor + iron aftershock + avatar dmg boost', () => {
  const { hero: w } = withHero();
  toLevel(HERO.maxLevel);
  command({ t: 'learn', skill: 'flare' });
  command({ t: 'talent', tier: 1, pick: 1 }); // 余烬: meteor
  const z1 = dummy(w.x + 6, w.z, ZTYPE.fat);
  command({ t: 'cast', skill: 'flare', x: w.x + 6, z: w.z });
  expect(Z.mhp[z1] - Z.hp[z1]).toBeCloseTo(PERK_VAL.meteor.dmg);
  expect(Z.stun[z1]).toBeCloseTo(PERK_VAL.meteor.stun);

  const { hero: iron } = withHero(HEROES.iron.unit);
  toLevel(HERO.maxLevel);
  command({ t: 'learn', skill: 'stomp' });
  command({ t: 'talent', tier: 1, pick: 0 }); // 余震: aftershock
  command({ t: 'talent', tier: 3, pick: 1 }); // 重锤: avatar
  const z2Id = Z.id[dummy(iron.x + 3, iron.z, ZTYPE.fat)];
  command({ t: 'cast', skill: 'stomp', x: 0, z: 0 });
  const afterFirst = Z.hp[zRowOf(z2Id, 0)];
  runSim(PERK_VAL.aftershock.delay + 0.15);
  expect(Z.hp[zRowOf(z2Id, 0)]).toBeLessThan(afterFirst);
  command({ t: 'cast', skill: 'unbowed', x: 0, z: 0 });
  expect(rollShot(iron).dmg).toBeGreaterThanOrEqual(iron.def.dmg * PERK_VAL.avatar.dmgMul - 1e-6);
});
