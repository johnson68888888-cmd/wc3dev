// The commander reads public information. Squads and player takeovers use the real command table.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { DEPUTY, IDLE_SECONDS } from '../data/ai.ts';
import { ARMY, PHASE, QUOTAS } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { HERO_AI } from '../data/hero-ai.ts';
import { UDEF } from '../data/units.ts';
import { dummy, freshGame, runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { vVisible } from '../world/vision.ts';
import { squadThink } from './army.ts';
import type { ArmyState } from './army-state.ts';
import { think } from './brain.ts';
import { commandArmy, travel } from './commander.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { HERO_BRAIN } from './hero-brain.ts';
import { issue } from './issue.ts';
import { escortCanReturn, escortPower } from './sortie.ts';
import { searchRemnants } from './sweep.ts';

function enable(): ArmyState {
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  return a;
}

test.each([true, false])('leaving L4 restores pilot %s and keeps independent preferences', (on) => {
  freshGame();
  command({ t: 'heroPilot', on, choose: false });
  enable();
  expect(heroPilot()).toMatchObject({ on: true, choose: false });
  expect(command({ t: 'heroPilot', on: false })).toBe('noControl');
  command({ t: 'deputy', style: 'army' });
  command({ t: 'deputy', level: 3 });
  expect(heroPilot().on).toBe(on);
  expect(SOL[0].ai).toBe(false);
  enable();
  command({ t: 'deputy', on: false });
  expect(heroPilot().on).toBe(on);
  expect(playerDeputy().army).toBeNull();
});

test('player soldier orders override whole mixed AI groups, only idle soldiers return', () => {
  freshGame();
  enable();
  const [s, h, p, r] = SOL;
  expect(SOL.every((u) => u.ai)).toBe(true);
  expect(command({ t: 'halt', ids: [s.id], kind: 'stop' })).toBe('');
  expect(command({ t: 'halt', ids: [h.id], kind: 'hold' })).toBe('');
  expect(command({ t: 'order', ids: [p.id], kind: 'patrol', x: 8, z: 6 })).toBe('');
  expect(issue({ t: 'order', ids: [s.id, r.id], kind: 'attack', x: 5, z: 5 })).toBe('playerControl');
  for (let i = 1; i < IDLE_SECONDS.soldier * SIM_HZ; i++) simStep(1 / SIM_HZ);
  expect(s.ai).toBe(false);
  simStep(1 / SIM_HZ);
  expect([s.ai, h.ai, p.ai, r.ai]).toEqual([true, false, false, true]);
  expect(uSpawn('ranger', 6, 6).ai).toBe(true);
});

test('distance triggers recall before dusk, one event per transition through defence and dawn', () => {
  const { hero } = withHero();
  const a = enable();
  EV.clear();
  commandArmy(a);
  expect(a.phase).toBe(PHASE.grow);
  hero.x = 90;
  G.nextWave = G.time + Math.hypot(hero.x, hero.z) / hero.def.spd;
  commandArmy(a);
  expect(a.phase).toBe(PHASE.recall);
  commandArmy(a);
  G.dawnAt = G.time + ARMY.command;
  commandArmy(a);
  expect(a.phase).toBe(PHASE.defend);
  G.dawnAt = 0;
  G.nextWave = G.time + G.rules.waveGap;
  commandArmy(a);
  expect(a.phase).toBe(PHASE.dawn);
  commandArmy(a);
  expect(a.phase).toBe(PHASE.grow);
  expect(Array.from(EV.kind.slice(0, EV.n))).toEqual(Array(4).fill(E.situation));
  expect(CMD.log.at(-1)?.cmd.t).toBe('deputy');
});

test.each(['army', 'balanced', 'turtle'] as const)(
  'quotas split both resources for %s and debit successful orders',
  (style) => {
    freshGame();
    const a = enable();
    command({ t: 'deputy', style, keep: 0 });
    for (const phase of [PHASE.grow, PHASE.defend]) {
      G.dawnAt = phase === PHASE.defend ? 1 : 0;
      commandArmy(a);
      const [recruit, hero] = QUOTAS[style][phase];
      for (const k of ['gold', 'wood'] as const) {
        const funds = wallet(HUMAN)[k];
        expect(a.hero[k]).toBe(Math.floor(funds * hero));
        expect(a.recruit[k]).toBe(Math.floor((funds - a.hero[k]) * recruit));
        expect(a.city[k] + a.hero[k] + a.recruit[k]).toBe(funds);
      }
    }
    const left = a.city.gold;
    expect(issue({ t: 'build', key: 'tower', x: 8, z: 8 })).toBe('');
    expect(a.city.gold).toBe(left - BDEF.tower.gold);
    command({ t: 'deputy', keep: DEPUTY.keeps.length - 1 });
    wallet(HUMAN).gold = BDEF.tower.gold;
    commandArmy(a);
    expect(a.city.gold).toBe(0);
    expect(command({ t: 'build', key: 'tower', x: -8, z: 8 })).toBe('');
    expect(wallet(HUMAN).gold).toBe(0);
  },
);

test('hero and recruiters cannot borrow city funds, then charge only their respective shares', () => {
  freshGame(true);
  const a = enable();
  const altar = placeBuilding('altar', 8, 0, true);
  const barracks = placeBuilding('barracks', -8, 0, true);
  placeBuilding('house', 0, 8, true);
  placeBuilding('tower', 0, -8, true);
  placeBuilding('tower', 6, -8, true);
  placeBuilding('saw', 12, 8, true);
  commandArmy(a);
  a.hero.gold = UDEF.hero.gold - 1;
  a.recruit.gold = UDEF.ranger.gold - 1;
  think(HERO_BRAIN);
  expect(altar.queue).toHaveLength(0);
  a.city.gold = 0;
  DEPUTY_BRAIN.sense();
  think(DEPUTY_BRAIN);
  expect(barracks.queue).toHaveLength(0);
  a.hero.gold++;
  a.recruit.gold++;
  think(HERO_BRAIN);
  expect(altar.queue).toEqual(['hero']);
  DEPUTY_BRAIN.sense();
  think(DEPUTY_BRAIN);
  expect(barracks.queue).toEqual(['ranger']);
  expect([a.hero.gold, a.recruit.gold, a.city.gold]).toEqual([0, 0, 0]);
});

test('the commander ignores fog, counts tower fire and pulls the opposite flank to a breach', () => {
  freshGame();
  const a = enable();
  uSpawn('ranger', -10, 5);
  placeBuilding('tower', -11, 0, true);
  dummy(ARMY.breach - 1, 0);
  vVisible.fill(0);
  commandArmy(a);
  expect(a.sides[0].pressure).toBe(0);
  expect(a.sides[1].fire).toBeGreaterThan(0);
  squadThink(a, 1);
  expect([...a.squad].sort()).toEqual([0, 1, 2, 3, ARMY.sortie]);
  const s = SOL[a.squad.indexOf(1)];
  expect(s.order.x).toBeLessThan(0);
  vVisible.fill(1);
  commandArmy(a);
  expect(a.breach).toBe(0);
  squadThink(a, 1);
  expect(s.order.kind).toBe('attack');
  expect(s.order.x).toBeGreaterThan(0);
  s.hp = s.def.hp * ARMY.wound - 1;
  squadThink(a, 1);
  expect(s.order.kind).toBe('move');
  expect(s.order.x).toBeLessThan(0);
});

test('a squad meets a zombie at an outer building past its tower line, not in open ground', () => {
  freshGame();
  const a = enable();
  placeBuilding('tower', 8, 0, true);
  const saw = placeBuilding('saw', 24, 0, true);
  dummy(saw.x + saw.def.w / 2 + 1, 0);
  vVisible.fill(1);
  commandArmy(a);
  expect(a.sides[0].edge).toBeGreaterThan(saw.x);
  squadThink(a, 0);
  const s = SOL[a.squad.indexOf(0)];
  expect(s.order).toMatchObject({ kind: 'attack' });
  expect(s.order.x).toBeGreaterThan(saw.x - ARMY.meet - 1);
  bDestroy(saw);
  commandArmy(a);
  squadThink(a, 0);
  expect(s.order.kind).not.toBe('attack');
});

test('bowmen enter the threatened tower and leave player-held towers alone', () => {
  freshGame();
  const a = enable();
  const east = placeBuilding('tower', 10, 0, true);
  const west = placeBuilding('tower', -10, 0, true);
  for (let i = 0; i < ARMY.sortie * ARMY.garrison; i++) uSpawn('ranger', 8, 0);
  command({ t: 'ctl', ids: { buildings: [west.id] }, ai: false });
  G.dawnAt = G.time + G.rules.waveGap;
  G.night = true;
  playerDeputy().sides = 1;
  expect(runSim(10, () => east.garN > 0)).toBe(true);
  expect(a.front).toBe(0);
  expect(west.garN).toBe(0);
  expect(BLD[0].garN).toBe(0);
});

test('a full escort leaves with the hero, then returns inside the base before the wave', () => {
  withHero();
  const a = enable();
  G.camps = [{ x: 40, z: 0, tier: 0, refilledAt: 0, left: 1 }];
  G.nextWave = G.time + G.rules.firstWave;
  runSim(ARMY.think * 2);
  expect(a.camp).toBe(-1);
  for (let i = 0; i < ARMY.full; i++) uSpawn('ranger', 6, 4);
  expect(runSim(30, () => a.sorties > 0)).toBe(true);
  expect(a.camp).toBe(heroPilot().camp);
  expect(a.camp).toBe(0);
  expect(runSim(G.rules.firstWave, () => G.time >= G.nextWave - 1 / SIM_HZ || G.wave > 0)).toBe(true);
  expect(a.phase).toBe(PHASE.recall);
  for (const s of SOL)
    if (s.alive && a.squad[s.slot] === ARMY.sortie) expect(Math.hypot(s.x, s.z)).toBeLessThan(BDEF.cc.terr);
});

test('a full escort too far away cannot lend its power to a solo trip', () => {
  const { hero } = withHero();
  const a = enable();
  for (let i = 0; i < ARMY.full; i++) uSpawn('ranger', -35, 0);
  squadThink(a, ARMY.sortie);
  expect(escortPower(a)).toBeGreaterThan(0);
  const x = 40;
  G.nextWave = G.time + travel(hero, x, 0) + HERO_AI.fight + 1;
  expect(escortCanReturn(a, hero, x, 0)).toBe(false);
  G.nextWave = G.time + G.rules.firstWave;
  expect(escortCanReturn(a, hero, x, 0)).toBe(true);
});

test('nightmare assaults only scouted nests with enough power and time', () => {
  withHero();
  const a = enable();
  G.diff = DIFFICULTIES[3].v;
  const nest = placeBuilding('nest', 40, 0, true, FACTION.horde);
  for (let i = 0; i < ARMY.full; i++) uSpawn('ranger', 4, 6);
  nest.seen = true;
  squadThink(a, ARMY.sortie);
  expect(a.nest).toBe(-1);
  toLevel(10);
  nest.seen = false;
  squadThink(a, ARMY.sortie);
  expect(a.nest).toBe(-1);
  nest.seen = true;
  G.nextWave = G.time + HERO_AI.fight;
  squadThink(a, ARMY.sortie);
  expect(a.nest).toBe(-1);
  G.nextWave = G.time + G.rules.waveGap;
  squadThink(a, ARMY.sortie);
  expect(a.nest).toBe(nest.id);
});

test('only visible forest far from town is opened by the watcher during the search', () => {
  const { hero } = withHero();
  enable();
  G.hero.skills.flare = 1;
  G.finalSpawned = G.bossDead = true;
  G.waveLeft = 1;
  vVisible.fill(1);
  gBlock[cellIdx(10, 0)] = CELL.tree;
  searchRemnants(hero);
  expect(G.hero.zones).toHaveLength(0);
  hero.x = 70;
  gBlock[cellIdx(hero.x + 3, hero.z)] = CELL.tree;
  vVisible.fill(0);
  searchRemnants(hero);
  expect(G.hero.zones).toHaveLength(0);
  vVisible.fill(1);
  searchRemnants(hero);
  expect(G.hero.zones).toHaveLength(1);
});

test('a final search waits for the boss to fall and the public count to dwindle', () => {
  freshGame();
  enable();
  G.finalSpawned = true;
  G.waveLeft = ARMY.searchLeft;
  expect(searchRemnants(SOL[0])).toBe(false);
  G.bossDead = true;
  G.waveLeft++;
  expect(searchRemnants(SOL[0])).toBe(false);
  G.waveLeft--;
  expect(searchRemnants(SOL[0])).toBe(true);
  expect(SOL[0].order.kind).toBe('attack');
});
