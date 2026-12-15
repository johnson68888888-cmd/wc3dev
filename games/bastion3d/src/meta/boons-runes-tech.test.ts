// Wave boons, field runes and WC3 tech research: deterministic rolls, combat bonuses, pickups and save/load parity.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { BOON_CHOICES, BOON_VAL } from '../data/boons.ts';
import { TECH_BONUS, TECH_DEF, TECH_MAX, TECH_TIME } from '../data/research.ts';
import { RUNE_RULE } from '../data/runes.ts';
import { UDEF } from '../data/units.ts';
import { findSpot, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { rollShot } from '../units/combat-stats.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { offerBoons } from './boons.ts';

test('dawn wave boons offer 3 distinct choices, apply effects and persist across saves', () => {
  withHero();
  expect(command({ t: 'boon', index: 0 })).toBe('noBoon');
  offerBoons();
  expect(G.boonOffer).toHaveLength(BOON_CHOICES);
  expect(new Set(G.boonOffer).size).toBe(BOON_CHOICES);
  const picked = G.boonOffer[1];
  expect(command({ t: 'boon', index: 1 })).toBe('');
  expect(G.boonOffer).toEqual([]);
  expect(G.boons[picked]).toBe(1);
  // force reinforce boon to verify instant reinforcements
  G.boonOffer = ['reinforce', 'xpRush', 'goldBounty'];
  const beforeSol = SOL.filter((s) => s.alive).length;
  expect(command({ t: 'boon', index: 0 })).toBe('');
  expect(SOL.filter((s) => s.alive).length).toBe(beforeSol + BOON_VAL.reinforce.rangers + BOON_VAL.reinforce.guards);
  const h0 = stateHash();
  loadGame(saveGame());
  expect(stateHash()).toBe(h0);
});

test('field runes spawn on new game and activate when the living hero touches them', () => {
  const { hero } = withHero();
  expect(G.runes.length).toBe(RUNE_RULE.startCount);
  // test dmg2x rune directly under hero
  G.runes = [{ id: 99, kind: 'dmg2x', x: hero.x + 0.5, z: hero.z }];
  runSim(0.1);
  expect(G.runes.length).toBe(0);
  expect(G.buffs.dmg2x).toBeGreaterThan(RUNE_RULE.buffDur - 1);
  // test regen rune resets hero skill cooldowns and heals allies
  G.hero.cd.pierce = 8;
  hero.hp = 50;
  G.runes = [{ id: 100, kind: 'regen', x: hero.x + 0.5, z: hero.z }];
  runSim(0.1);
  expect(G.hero.cd.pierce).toBe(0);
  expect(hero.hp).toBe(hero.def.hp);
});

test('WC3 research upgrades weapon dmg, soldier armor/hp and building fort hp across levels 1-3', () => {
  withHero();
  wallet(HUMAN).gold = 5000;
  wallet(HUMAN).wood = 5000;
  expect(command({ t: 'research', id: BLD[0].id, key: 'weapon' })).toBe('needBld:兵营');
  const { id } = placeBuilding('barracks', ...findSpot('barracks'), true);
  const r = uSpawn('ranger', 0, 8);
  const baseDmg = rollShot(r).dmg;
  expect(command({ t: 'research', id, key: 'weapon' })).toBe('');
  runSim(TECH_TIME);
  expect(G.tech.weapon).toBe(1);
  expect(rollShot(r).dmg).toBeCloseTo(baseDmg * (1 + TECH_BONUS.weaponDmg[1]), 4);
  expect(command({ t: 'research', id, key: 'armor' })).toBe('');
  runSim(TECH_TIME);
  expect(r.def.armor).toBe((UDEF.ranger.armor ?? 0) + TECH_BONUS.armorAdd[1]);
  expect(r.def.hp).toBe(Math.round(UDEF.ranger.hp * (1 + TECH_BONUS.armorHp[1])));
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  const ccHp0 = cc?.mhp ?? 0;
  if (!cc) throw Error('no command centre');
  for (let lv = 0; lv < TECH_MAX; lv++) {
    expect(command({ t: 'research', id: cc.id, key: 'fort', pick: lv === TECH_MAX - 1 ? 0 : undefined })).toBe('');
    runSim(TECH_TIME);
  }
  expect(command({ t: 'research', id: cc.id, key: 'fort' })).toBe('techMax');
  expect(cc?.mhp).toBe(Math.round(ccHp0 * (1 + TECH_BONUS.fortHp[TECH_MAX])));
  expect(wallet(HUMAN).gold).toBeLessThan(5000 - TECH_DEF.fort.cost[0].gold);
});
