// Ghoul growth and effects: 统御 / intelligence / 魂火 scaling, chilling claws, the frost burst on death, Death Aura
// attack speed, end-of-step stat refresh and save sync.
import { expect, test } from 'vitest';
import { HEROES } from '../data/hero.ts';
import { SKILL } from '../data/skills.ts';
import { SUMMON_GROWTH } from '../data/summon-growth.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { soldierRate } from '../units/stat-mods.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { ghoulClaw, ghoulDef, summonPow } from './ghouls.ts';
import { soulGain, soulStacks } from './summon-souls.ts';

const raise = (): Soldier => {
  const hero = withHero(HEROES.lichking.unit).hero;
  command({ t: 'learn', skill: 'raiseghoul' });
  expect(command({ t: 'cast', skill: 'raiseghoul', x: hero.x, z: hero.z })).toBe('');
  return SOL.find((s) => s.alive && s.def.key === 'ghoul') as Soldier;
};
const events = (k: number): number => Array.from({ length: EV.n }, (_, i) => EV.kind[i]).filter((e) => e === k).length;
/** Runs `sec` of sim, counting events of kind k. */
const count = (sec: number, k: number): number => {
  let n = 0;
  runSim(sec, undefined, () => {
    n += events(k);
  });
  return n;
};

test('a level-1 knight raises Ghouls with their own heavy-armoured stats', () => {
  const g = raise();
  expect(summonPow()).toBe(1);
  expect(g.def.armorType).toBe('heavy');
  expect(g.def.hp).toBe(UDEF.ghoul.hp);
  expect(g.def.dmg).toBe(UDEF.ghoul.dmg);
});

test('Ghouls grow with the knight: levels (stats, intelligence) and soul stacks', () => {
  raise();
  const lv1 = ghoulDef(1);
  toLevel(6);
  const lv6 = ghoulDef(1);
  expect(summonPow()).toBeGreaterThan(1);
  expect(lv6.hp).toBeGreaterThan(lv1.hp);
  expect(lv6.dmg).toBeGreaterThan(lv1.dmg);
  const pow = summonPow();
  G.hero.souls = SUMMON_GROWTH.souls.per * 2;
  expect(soulStacks()).toBe(2);
  expect(summonPow()).toBeCloseTo(pow + 2 * SUMMON_GROWTH.souls.step);
  G.hero.souls = SUMMON_GROWTH.souls.per * 1000;
  expect(soulStacks()).toBe(SUMMON_GROWTH.souls.max);
});

test('living Ghouls follow the knight at the end of a step, and a save rebuilds the same stats', () => {
  const g = raise();
  const hp0 = g.def.hp;
  G.hero.souls = SUMMON_GROWTH.souls.per * 5;
  runSim(0.1);
  expect(g.def.hp).toBeGreaterThan(hp0);
  expect(g.hp).toBeLessThanOrEqual(g.def.hp);
  const h0 = stateHash();
  loadGame(saveGame());
  expect(stateHash()).toBe(h0);
});

test('a soul stack reached emits one event; kills by other heroes feed nothing', () => {
  raise();
  EV.clear();
  soulGain(SUMMON_GROWTH.souls.per - 1);
  expect(events(E.soulStack)).toBe(0);
  soulGain(1);
  expect(events(E.soulStack)).toBe(1);
  withHero(HEROES.iron.unit);
  soulGain(100);
  expect(G.hero.souls).toBe(0);
});

test("a Ghoul's claw chills the zombie it hits", () => {
  const g = raise();
  const zi = dummy(g.x + 1, g.z, ZTYPE.walker);
  EV.clear();
  ghoulClaw(zi);
  expect(Z.slow[zi]).toBeCloseTo(SKILL.raiseghoul.claw);
  expect(events(E.ghoulClaw)).toBe(1);
});

test('a fallen Ghoul bursts in frost once: damage and slow round it', () => {
  const g = raise();
  const zi = dummy(g.x + 1, g.z, ZTYPE.fat);
  uDamage(g, 99999, 'chaos');
  expect(count(1.2, E.ghoulBurst)).toBe(1);
  expect(Z.hp[zi]).toBeLessThan(Z.mhp[zi]);
  expect(Z.slow[zi]).toBeGreaterThan(0);
});

test('Ghouls burst once as their time runs out', () => {
  raise();
  expect(count(SKILL.raiseghoul.dur + 0.2, E.ghoulBurst)).toBe(SKILL.raiseghoul.count[0]);
  expect(SOL.some((s) => s.alive && s.def.key === 'ghoul')).toBe(false);
});

test('Death Aura quickens Ghoul attacks and nobody else', () => {
  const g = raise();
  const base = soldierRate(g);
  G.hero.skills.deathaura = 1;
  expect(soldierRate(g)).toBeCloseTo(base * SKILL.deathaura.ghoulRate[0]);
  const hero = SOL.find((s) => s.alive && s.def.hero) as Soldier;
  expect(soldierRate(hero)).toBeCloseTo(hero.def.rate);
});
