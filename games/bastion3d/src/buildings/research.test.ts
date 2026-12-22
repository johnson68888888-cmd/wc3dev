// Real-time jobs, branch effects, ownership and replay of paid and cancelled research.
import { expect, test } from 'vitest';
import {
  TECH_BONUS as B,
  type Branch,
  REFINE,
  refineMul,
  refinePrice,
  TECH_DEF,
  TECH_MAX,
  TECH_PLAN,
  TECH_TIME,
  type TechKey,
} from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { botThink } from '../dev/autoplay.ts';
import { findSpot, freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { replayGame, SIM_HZ } from '../sim/sim.ts';
import { shotDmg, soldierRate } from '../units/stat-mods.ts';
import { uSpawn } from '../units/units.ts';
import { bldDmg, bldRange, bldRate } from './bld-mods.ts';
import { BLD, type Building, bDamage, placeBuilding } from './buildings.ts';
import { techCost } from './research.ts';
import { researchProgress } from './research-state.ts';

const barracks = () => placeBuilding('barracks', ...findSpot('barracks'), true);

test('only valid, funded, exclusive research jobs start. Cancel once for a full refund', () => {
  freshGame();
  const a = barracks();
  const b = barracks();
  const w = wallet(HUMAN);
  const job = { t: 'research', id: a.id, key: 'weapon' } as const;
  expect(command({ ...job, key: 'constructor' as TechKey })).toBe('noTech');
  expect(command({ ...job, key: 'fort' })).toBe('needBld:指挥中心');
  expect(command({ ...job, pick: 1 })).toBe('noChoice');
  const price = TECH_DEF.weapon.cost[0];
  w.gold = price.gold - 1;
  expect(command(job)).toBe('noRes');
  w.gold++;
  expect(command(job)).toBe('');
  expect(w.gold).toBe(0);
  expect(command({ ...job, id: b.id })).toBe('techBusy');
  expect(command({ ...job, key: 'armor' })).toBe('techBusy');
  expect(command({ t: 'train', id: a.id, unit: 'ranger' })).toBe('techBusy');
  runSim(TECH_TIME / 2);
  expect(researchProgress(G.research[0])).toBeCloseTo(0.5, 1);
  const old = { ...w };
  expect(command({ t: 'cancelResearch', id: b.id })).toBe('cantCancel');
  expect(command({ t: 'cancelResearch', id: a.id })).toBe('');
  expect(w.gold - old.gold).toBe(price.gold);
  expect(w.wood - old.wood).toBe(price.wood);
  expect(command({ t: 'cancelResearch', id: a.id })).toBe('cantCancel');
  expect(command({ t: 'train', id: a.id, unit: 'ranger' })).toBe('');
  expect(command(job)).toBe('training');
  runSim(TECH_TIME);
  expect(G.tech.weapon).toBe(0);
});

test('destroying a lab loses its work, a concurrent job at another barracks completes', () => {
  freshGame();
  const a = barracks();
  const b = barracks();
  expect(command({ t: 'research', key: 'weapon', id: a.id })).toBe('');
  expect(command({ t: 'research', key: 'armor', id: b.id })).toBe('');
  const gold = wallet(HUMAN).gold;
  bDamage(a, 1e6, 'chaos');
  runSim(1 / SIM_HZ);
  expect(wallet(HUMAN).gold).toBe(gold);
  expect(G.research).toHaveLength(1);
  runSim(TECH_TIME);
  expect(G.tech).toMatchObject({ weapon: 0, armor: 1 });
});

function complete(b: Building, key: TechKey, pick: Branch): void {
  const job = { t: 'research', id: b.id, key } as const;
  for (let lv = 1; lv < TECH_MAX; lv++) {
    expect(command(job)).toBe('');
    runSim(TECH_TIME);
  }
  expect(command(job)).toBe('noChoice');
  expect(command({ ...job, pick: 2 as Branch })).toBe('noChoice');
  expect(command({ ...job, pick })).toBe('');
  const save = saveGame();
  const hash = stateHash();
  G.research[0].pick = pick === 0 ? 1 : 0;
  expect(stateHash()).not.toBe(hash);
  G.research[0].pick = pick;
  expect(save.g.research[0].pick).toBe(pick);
  runSim(TECH_TIME);
  expect(G.spec[key]).toBe(pick);
  expect(command({ ...job, pick })).toBe('noChoice');
}

test.each([0, 1] as const)('specialization %i advances only its chosen bonuses for existing and new units', (pick) => {
  freshGame();
  const b = barracks();
  const r = uSpawn('ranger', 0, 8);
  const t = placeBuilding('tower', ...findSpot('tower'), true);
  const rate = bldRate(t);
  const dmg = bldDmg(t);
  const range = bldRange(t);
  const hp = t.mhp;
  const a = pick === 0 ? TECH_MAX : TECH_MAX - 1;
  const c = pick === 1 ? TECH_MAX : TECH_MAX - 1;
  complete(b, 'weapon', pick);
  const speed = pick === 1 ? 1 + B.speed : 1;
  expect(shotDmg(r, 1)).toBeCloseTo(1 + B.weaponDmg[a]);
  expect(bldDmg(t)).toBeCloseTo(dmg * (1 + B.weaponDmg[a]));
  expect(soldierRate(r)).toBeCloseTo(r.def.rate / speed);
  expect(bldRate(t)).toBeCloseTo(rate / speed);
  complete(b, 'armor', pick);
  expect(r.def.armor).toBe((UDEF.ranger.armor ?? 0) + B.armorAdd[a]);
  expect(r.def.hp).toBe(Math.round(UDEF.ranger.hp * (1 + B.armorHp[c])));
  expect(uSpawn('ranger', 0, 9).def).toEqual(r.def);
  complete(BLD[0], 'fort', pick);
  expect(t.mhp).toBe(Math.round(hp * (1 + B.fortHp[a])));
  expect(bldRange(t)).toBeCloseTo(range + B.fortRange[c]);
  const hash = stateHash();
  G.spec.fort = pick === 0 ? 1 : 0;
  expect(stateHash()).not.toBe(hash);
});

test('cancel, restart, resume halfway and replay agree to the tick', () => {
  const seed = 5;
  newGame(1, seed);
  const id = BLD[0].id;
  const start = { t: 'research', key: 'fort', id } as const;
  expect(command(start)).toBe('');
  runSim(1 / SIM_HZ);
  expect(command({ t: 'cancelResearch', id })).toBe('');
  expect(command(start)).toBe('');
  const finish = G.step + TECH_TIME * SIM_HZ;
  runSim(TECH_TIME / 2);
  const save = saveGame();
  const mid = stateHash();
  const log = [...CMD.log];
  function finishJob(): void {
    runSim(TECH_TIME, () => G.step === finish - 1);
    expect(G.tech.fort).toBe(0);
    runSim(1 / SIM_HZ);
    expect(G.tech.fort).toBe(1);
  }
  finishJob();
  const end = stateHash();
  loadGame(save);
  expect(stateHash()).toBe(mid);
  finishJob();
  expect(stateHash()).toBe(end);
  replayGame(1, seed, log, finish);
  expect(stateHash()).toBe(end);
});

test.each(['army', 'turtle', 'balanced'] as const)('L3 chooses %s specializations when funded', (style) => {
  freshGame();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 1e5;
  expect(command({ t: 'deputy', on: true, level: 3, style })).toBe('');
  runSim(180, () => Object.keys(G.spec).length === 3);
  expect(G.spec).toEqual(TECH_PLAN[style]);
  expect(CMD.log).toHaveLength(1);
});

test('scripted player waits for the running job and uses the swordmaster army plan', () => {
  freshGame();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 1e5;
  barracks();
  G.tech.weapon = TECH_MAX - 1;
  botThink('blademaster');
  botThink('blademaster');
  expect(CMD.log.filter((r) => r.cmd.t === 'research' && r.cmd.key === 'weapon')).toHaveLength(1);
  runSim(TECH_TIME);
  expect(G.spec.weapon).toBe(TECH_PLAN.army.weapon);
});

test('past the last level refinement never ends, each step dearer than the last and adding less', () => {
  freshGame();
  const b = barracks();
  const r = uSpawn('ranger', 0, 8);
  G.tech.weapon = TECH_MAX;
  G.spec.weapon = 0;
  const top = shotDmg(r, 1);
  const job = { t: 'research', id: b.id, key: 'weapon' } as const;
  for (let n = 1; n <= 3; n++) {
    const last = TECH_DEF.weapon.cost[TECH_MAX - 1];
    expect(techCost('weapon').gold).toBe(Math.round(last.gold * refinePrice(n)));
    wallet(HUMAN).gold = techCost('weapon').gold;
    wallet(HUMAN).wood = techCost('weapon').wood;
    expect(command(job)).toBe('');
    runSim(REFINE.seconds);
    expect(G.tech.weapon).toBe(TECH_MAX + n);
    expect(shotDmg(r, 1)).toBeCloseTo(top * refineMul(n));
  }
  expect(refineMul(2) - refineMul(1)).toBeGreaterThan(refineMul(9) - refineMul(8));
  expect(refinePrice(1000)).toBe(REFINE.top);
});
