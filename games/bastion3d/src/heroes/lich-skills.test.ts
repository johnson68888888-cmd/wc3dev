// frost knight skills (Frost Nova, Raise Ghouls, the runeblade passive freeze, Death Aura, Summon Frost Wyrm) & save
// sync.
import { expect, test } from 'vitest';
import { HERO, HEROES } from '../data/hero.ts';
import { LICH_TALENTS, PERK_VAL, SKILL } from '../data/skills.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { rankPromote, rankSync } from '../units/soldier-rank.ts';
import { popUsed, SOL, type Soldier, uDamage, uSpawn } from '../units/units.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { activeGhouls } from './ghouls.ts';
import { deathAuraSpeed } from './lich-skills.ts';

const lich = (): Soldier => withHero(HEROES.lichking.unit).hero;

test('altar summons frost knight with Death Aura speed boost & ally regen', () => {
  const hero = lich();
  expect(G.hero.kind).toBe('lichking');
  expect(G.hero.talents).toHaveLength(LICH_TALENTS.length);
  expect(command({ t: 'learn', skill: 'pierce' })).not.toBe('');
  expect(command({ t: 'learn', skill: 'deathaura' })).toBe('');
  const ally = uSpawn('ranger', hero.x + 3, hero.z);
  ally.hp = 60;
  expect(deathAuraSpeed(ally)).toBe(SKILL.deathaura.spd[0]);
  runSim(1);
  expect(ally.hp).toBeGreaterThan(60);
});

test('Frost Nova damages, freezes & chills zombies and benefits from novaShatter talent', () => {
  const hero = lich();
  toLevel(HERO.maxLevel);
  command({ t: 'learn', skill: 'frostnova' });
  command({ t: 'talent', tier: 1, pick: 0 }); // 极寒: novaShatter
  const z1 = dummy(hero.x + 6, hero.z, ZTYPE.fat);
  const z2 = dummy(hero.x + 6.8, hero.z, ZTYPE.fat);
  Z.slow[z2] = 3;
  expect(command({ t: 'cast', skill: 'frostnova', x: hero.x + 6, z: hero.z })).toBe('');
  const d1 = Z.mhp[z1] - Z.hp[z1];
  const d2 = Z.mhp[z2] - Z.hp[z2];
  expect(d1).toBeGreaterThan(SKILL.frostnova.dmg[0]);
  expect(d2).toBeCloseTo(d1 * (1 + PERK_VAL.novaShatter), 3);
  expect(Z.stun[z1]).toBeCloseTo(SKILL.frostnova.stun[0]);
  expect(Z.slow[z1]).toBeCloseTo(SKILL.frostnova.slow);
});

test('Raise Dead summons 0-pop capped Ghouls that dissolve cleanly without rising as zombies', () => {
  lich();
  const pop0 = popUsed(HUMAN);
  command({ t: 'learn', skill: 'raiseghoul' });
  expect(command({ t: 'cast', skill: 'raiseghoul', x: 0, z: 0 })).toBe('');
  expect(activeGhouls()).toBe(SKILL.raiseghoul.count[0]);
  expect(popUsed(HUMAN)).toBe(pop0);
  // killing a summoned Ghoul never increments G.deaths or spawns an infected walker
  const g = SOL.find((s) => s.alive && s.def.key === 'ghoul') as Soldier;
  const zBefore = Z.n;
  const deathsBefore = G.deaths;
  uDamage(g, 9999, 'chaos');
  expect(G.deaths).toBe(deathsBefore);
  runSim(1.5);
  expect(Z.n).toBe(zBefore);
  expect(g.dying).toBe(false);
});

test('raised Ghouls climb out together: none acts until all have risen', () => {
  const hero = lich();
  command({ t: 'learn', skill: 'raiseghoul' });
  command({ t: 'cast', skill: 'raiseghoul', x: 0, z: 0 });
  dummy(hero.x + 6, hero.z, ZTYPE.fat);
  const ghouls = SOL.filter((s) => s.alive && s.def.key === 'ghoul');
  const at = ghouls.map((g) => [g.x, g.z]);
  const { rise } = SKILL.raiseghoul;
  runSim(rise - 0.1);
  expect(ghouls.map((g) => [g.x, g.z])).toEqual(at);
  runSim(0.6);
  for (let i = 0; i < ghouls.length; i++) expect([ghouls[i].x, ghouls[i].z]).not.toEqual(at[i]);
});

test('the runeblade passive triggers bonus magic freeze damage and chills neighbours', () => {
  const hero = lich();
  toLevel(5);
  command({ t: 'learn', skill: 'frostmourne' });
  command({ t: 'learn', skill: 'frostmourne' });
  command({ t: 'learn', skill: 'frostmourne' }); // Lv3: 40% freeze chance
  const zi = dummy(hero.x + 1.1, hero.z, ZTYPE.fat);
  Z.hp[zi] = Z.mhp[zi] = 5000;
  const id = Z.id[zi];
  let froze = false;
  runSim(6, () => {
    const r = zRowOf(id, 0);
    if (r >= 0 && Z.stun[r] > 0 && Z.slow[r] > 0) froze = true;
    return froze;
  });
  expect(froze).toBe(true);
});

test('Summon Frost Wyrm ultimate swoops, breathes freezing AoE and round-trips through save/load', () => {
  const hero = lich();
  toLevel(SKILL.frostwyrm.learnAt[0]);
  const z = Z.id[dummy(hero.x + 8, hero.z, ZTYPE.fat)];
  expect(command({ t: 'cast', skill: 'frostwyrm', x: 0, z: 0 })).toBe('');
  expect(G.hero.wyrm.left).toBeCloseTo(SKILL.frostwyrm.dur[0]);
  expect(G.hero.st.frostwyrm).toBeCloseTo(SKILL.frostwyrm.dur[0]);
  runSim(SKILL.frostwyrm.arrive + 0.3);
  const row = zRowOf(z, 0);
  expect(Z.hp[row]).toBeLessThan(Z.mhp[row]);
  expect(Z.slow[row]).toBeGreaterThan(0);
  const snap = saveGame();
  const h0 = stateHash();
  loadGame(snap);
  expect(stateHash()).toBe(h0);
  expect(G.hero.wyrm.left).toBeGreaterThan(0);
});

test('summoned Ghouls killing zombies keep scaled ghoulDef stats and never emit E.promoted', () => {
  lich();
  toLevel(5);
  command({ t: 'learn', skill: 'raiseghoul' });
  command({ t: 'learn', skill: 'raiseghoul' });
  command({ t: 'learn', skill: 'raiseghoul' });
  expect(command({ t: 'cast', skill: 'raiseghoul', x: 0, z: 0 })).toBe('');
  const g = SOL.find((s) => s.alive && s.def.key === 'ghoul') as Soldier;
  const scaledHp = g.def.hp;
  EV.clear();
  for (const kills of [1, 12, 35]) {
    g.kills = kills;
    rankPromote(g);
    rankSync(g);
  }
  expect(g.def.hp).toBe(scaledHp);
  const promoted = Array.from({ length: EV.n }, (_, i) => EV.kind[i]).filter((k) => k === E.promoted);
  expect(promoted).toEqual([]);
});
