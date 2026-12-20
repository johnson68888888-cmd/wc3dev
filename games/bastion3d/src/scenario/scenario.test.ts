// Hand-made map rules in the sim: landmarks are taken and lost, held mines pay, traps and caches fire, night and dawn
// triggers switch zones and the sky, raids take undefended landmarks back.
import { expect, test } from 'vitest';
import { MAP_SITE } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { ZTYPE } from '../data/zombies.ts';
import { HUMAN } from '../sim/faction.ts';
import { ecoRecalc, newGame } from '../sim/game.ts';
import { G, wallet, zombieSpd } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { Z, ZSTATE, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
import { LAYER, layerIdx } from './layer-gen.ts';
import { WX } from './scn-state.ts';
import { siteStep } from './sites.ts';
import { mapDawn, mapNight } from './triggers.ts';

const DT = 0.05;

/** A new game on the preset, the base founded. */
function start(id: string): void {
  const p = MAP_PRESETS.find((m) => m.id === id);
  if (!p) throw new Error(id);
  newGame(1, 1, p.map);
  if (!G.founded) foundBaseAt(CAMP.x, CAMP.z, false);
}

/** Runs the landmark step for `s` seconds. */
function run(s: number): void {
  for (let t = 0; t < s / DT; t++) {
    G.step++;
    zIndex();
    siteStep(DT);
  }
}

/** Moves every soldier away, then n of them onto landmark k. */
function garrison(k: number, n: number): void {
  for (const s of SOL) s.x = s.z = 1e4;
  for (let i = 0; i < n; i++) {
    SOL[i].x = LAYER.sites[k].x;
    SOL[i].z = LAYER.sites[k].z;
  }
}

/** n awake zombies on landmark k. */
function horde(k: number, n: number): number[] {
  const p = LAYER.sites[k];
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(zSpawn(ZTYPE.walker, p.x + (i % 3) - 1, p.z + ((i / 3) | 0) - 1, true, 1));
  return out;
}

test('a mine is taken by soldiers alone, pays every economy tick, and falls back to the horde', () => {
  start('ring_fortress');
  // The mine may have sleeping guards. Start the uncontested capture after clearing them.
  zClear();
  const k = LAYER.doc?.sites.findIndex((s) => s.kind === 'mine') ?? -1;
  expect(k).toBeGreaterThanOrEqual(0);
  ecoRecalc();
  const base = G.income[HUMAN].gold;
  garrison(k, 2);
  run(MAP_SITE.takeT + 1);
  expect(G.scn.own[k]).toBe(1);
  ecoRecalc();
  expect(G.income[HUMAN].gold).toBeGreaterThan(base);
  garrison(k, 0);
  horde(k, 3);
  run(MAP_SITE.loseT + 1);
  expect(G.scn.own[k]).toBe(0);
});

test('a held trap drops its rocks on a crowd: damage, a stun, then a cooldown', () => {
  start('iron_canyon');
  const k = LAYER.doc?.sites.findIndex((s) => s.kind === 'trap') ?? -1;
  G.scn.own[k] = 1;
  garrison(k, 1);
  const zs = horde(k, MAP_SITE.trap.crowd);
  const hp = zs.map((i) => Z.hp[i]);
  run(0.3);
  expect(G.scn.cd[k]).toBeGreaterThan(0);
  expect(zs.some((i, n) => Z.hp[i] < hp[n] || Z.state[i] !== ZSTATE.active)).toBe(true);
});

test('an unguarded cache opens for a soldier: gold once', () => {
  start('harbor_bastion');
  const doc = LAYER.doc;
  const k = doc ? layerIdx(doc.sites, 'wreck_n') : -1;
  const gold = wallet(HUMAN).gold;
  garrison(k, 1);
  run(0.5);
  expect(G.scn.own[k]).toBe(1);
  expect(wallet(HUMAN).gold).toBe(gold + (doc?.sites[k].gold ?? 0));
  run(0.5);
  expect(wallet(HUMAN).gold).toBe(gold + (doc?.sites[k].gold ?? 0));
});

test('harbor tide: the flood zones rise at night and ebb at dawn', () => {
  start('harbor_bastion');
  expect(G.scn.zones).toBe(0);
  mapNight(2);
  expect(G.scn.zones).not.toBe(0);
  mapDawn(2);
  expect(G.scn.zones).toBe(0);
});

test('blood moon speeds the horde for one night; a blizzard slows it', () => {
  start('citadel_throne');
  const spd = zombieSpd();
  mapNight(4);
  expect(zombieSpd()).toBeGreaterThan(spd);
  mapDawn(4);
  expect(zombieSpd()).toBe(spd);
  start('frost_citadel');
  mapNight(3);
  expect(G.scn.wx).toBe(WX.blizzard);
  expect(zombieSpd()).toBeLessThan(spd);
});

test('a raid on held mines: the undefended one falls at once and zombies come for it', () => {
  start('endless_plains');
  const k = LAYER.doc?.sites.findIndex((s) => s.kind === 'mine') ?? -1;
  G.scn.own[k] = 1;
  garrison(k, 0);
  const n = Z.n;
  mapNight(2);
  expect(G.scn.own[k]).toBe(0);
  expect(Z.n).toBeGreaterThan(n);
});
