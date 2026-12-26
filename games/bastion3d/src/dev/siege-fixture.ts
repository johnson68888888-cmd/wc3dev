// Benchmark scenarios: the DESIGN.md scale target, 3000 active zombies closing in on a walled, defended camp, the
// same siege fought by soldiers and a geared hero (the per-step paths of units, skills and legends), by full
// garrisons, with the build deputy repairing, and with the horde commander's squads holding round it.

import { rng, TAU } from '@wc3dev/core';
import { freshHorde } from '../ai/faction-state.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { placeNests } from '../buildings/nests.ts';
import { FACTION } from '../data/factions.ts';
import { ZTYPE } from '../data/zombies.ts';
import { type Gear, gearSlot } from '../gear/gear.ts';
import { heroRefresh, heroSpawned } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { setUnitBoost } from '../units/army-boost.ts';
import { uSpawn } from '../units/units.ts';
import { computeFlow } from '../world/flow.ts';
import { HALF } from '../world/grid.ts';
import { SQUADS } from '../zombies/squads.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { freshGame, wallRing } from './test-fixtures.ts';

const SIEGE_ZOMBIES = 3000;
/** Bytes a siege step may allocate (docs/rules/performance.md: hot paths don't allocate; the seeded rng's boxed
 *  results are the ≈ 6 KB left). */
export const STEP_ALLOC_BUDGET = 12 * 1024;

/** Fresh siege: towers and a ballista inside a palisade ring, SIEGE_ZOMBIES zombies on a ring 25-60 m out. */
export function siege(): void {
  freshGame();
  for (const [x, z] of [
    [6, 6],
    [-6, 6],
    [6, -6],
    [-6, -6],
  ])
    placeBuilding('tower', x, z, true);
  placeBuilding('ballista', 0, -9, true);
  wallRing('wall', HALF - 14, HALF - 14, HALF + 13, HALF + 13);
  computeFlow();
  const r = rng(11);
  for (let k = 0; k < SIEGE_ZOMBIES; k++) {
    const a = r() * TAU;
    const d = 25 + r() * 35;
    zSpawn(
      k % 10 === 0 ? ZTYPE.runner : k % 25 === 0 ? ZTYPE.fat : ZTYPE.walker,
      Math.cos(a) * d,
      Math.sin(a) * d,
      true,
      1,
    );
  }
  wallet(HUMAN).gold = 0;
}

const ARMY_SOLDIERS = 60;
/** Legendary gear whose effects fire per shot, kill or aura shot (data/legend.ts). */
const ARMY_GEAR: Gear[] = [
  { base: 'bow', q: 4, lv: 5, aff: [{ k: 'dmg', v: 6 }], leg: 'thunder' },
  { base: 'ring', q: 4, lv: 5, aff: [{ k: 'dmg', v: 4 }], leg: 'corpse' },
  { base: 'mail', q: 4, lv: 5, aff: [{ k: 'hp', v: 40 }], leg: 'cloak' },
];

/** The siege with ARMY_SOLDIERS rangers and snipers and a hero carrying ARMY_GEAR, its aura learnt, in the camp. */
export function army(): void {
  siege();
  // Stagger a second wave to keep live fire in the 1500..1900 allocation window with faster direct shots.
  for (let i = 0; i < Z.n; i++) {
    Z.hp[i] *= 1.45;
    Z.mhp[i] *= 1.45;
    if (i % 7 === 0) {
      Z.state[i] = ZSTATE.dormant;
      Z.wakeT[i] = 54 + (i % 23);
    }
  }
  for (let i = 0; i < ARMY_SOLDIERS; i++) uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 10) - 5, 2 + Math.floor(i / 10));
  heroSpawned(uSpawn('hero', 0, 0));
  for (const g of ARMY_GEAR) G.hero.items[gearSlot(g)] = structuredClone(g);
  G.hero.skills.aura = 3;
}

/** Strong targets keep all three kinds of follow-up firing through the measurement window. */
export function empoweredArmy(): void {
  army();
  for (let i = 0; i < Z.n; i++) Z.hp[i] = Z.mhp[i] = Z.hp[i] * 6;
  for (const kind of ['ranger', 'sniper'] as const)
    setUnitBoost(kind, {
      auraHaste: 0.15,
      auraRadius: 10,
      haste: 0.3,
      skillRadius: 0.3,
      skillHaste: 0.3,
      crit: 0.1,
      leech: 0.1,
      overheal: 0.5,
      shieldTime: 3,
      shieldCap: 0.25,
      growthDmg: 0.02,
      growthLimit: 5,
      growthPeriod: 1,
      growthHold: 3,
      rules: [
        {
          id: 1,
          on: 'hit',
          action: { type: 'burst', center: 'victim', radius: 3, delay: 0.3, targets: 8, share: 0.1 },
        },
        { id: 2, on: 'hit', action: { type: 'pierce', radius: 5, halfWidth: 0.6, targets: 4, share: 0.2 } },
        { id: 3, on: 'hit', every: 3, cooldown: 1, action: { type: 'chain', radius: 4, targets: 5, share: 0.2 } },
      ],
    });
}

/** The same army siege, with the hero choosing spells and a defensive post at night. */
export function heroSiege(): void {
  army();
  G.night = true;
  G.hero.level = 5;
  heroRefresh();
  if (command({ t: 'heroPilot', on: true })) throw new Error('hero delegation refused');
}

/** Fully delegated siege, including the human army, hero and city. */
export function fullSiege(): void {
  heroSiege();
  G.dawnAt = G.time + G.rules.waveGap;
  if (command({ t: 'deputy', level: 4, on: true })) throw new Error('full delegation refused');
}

/** Warm the order and combat paths before sampling the same live-fire window as army(). */
export function warmFullSiege(): void {
  fullSiege();
  for (let i = 0; i < 2000; i++) siegeStep();
  fullSiege();
}

/** The siege with every tower and the command center garrisoned to capacity by rangers walking in. */
export function garrisoned(): void {
  siege();
  for (const b of BLD) {
    const n = b.def.garrison ?? 0;
    for (let i = 0; i < n; i++) uSpawn('ranger', b.x + i - n / 2, b.z + b.def.w / 2 + 0.5).enter = b.id;
  }
}

/**
 * The siege with the build deputy on, no reserve and gold to spare: it repairs walls and rebuilds them as they fall.
 */
export function deputySiege(): void {
  siege();
  command({ t: 'deputy', on: true, keep: 0 });
  wallet(HUMAN).gold = 1e6;
  wallet(HUMAN).wood = 1e6;
}

/** The siege with the horde commander on, knowing every building: the zombies split into four holding squads, one
 *  per side, waiting 40 m out (none is ready to charge, so each think senses all of them). */
export function hordeSiege(): void {
  siege();
  const h = freshHorde();
  h.seen = BLD.map(() => 1);
  for (let q = 0; q < 4; q++) h.sq[q] = { side: q, hold: true, rally: 40, t: G.time };
  G.factions[FACTION.horde].horde = h;
  for (let i = 0; i < Z.n; i++) Z.sq[i] = (i % 4) + 1;
  if (SQUADS < 4) throw new Error('too few squad slots');
}

/** The horde siege with the whole horde faction: its start nests plus towers and pools round them up to `n` horde
 *  buildings (design/horde-buildings.md 10: at most 20), and a rot lane out from the first nest. */
export function hordeBaseSiege(n = 20): void {
  hordeSiege();
  const h = G.factions[FACTION.horde].horde;
  if (h) h.full = true;
  placeNests();
  const nests = BLD.filter((b) => b.f === FACTION.horde);
  for (let k = 0; BLD.filter((b) => b.f === FACTION.horde).length < n && k < 200; k++) {
    const nest = nests[k % nests.length];
    if (!nest) break;
    const a = (k * 2.399) % TAU;
    const d = nest.def.w / 2 + 4 + (k % 3) * 3;
    placeBuilding(k % 3 ? 'spike' : 'pool', nest.x + Math.cos(a) * d, nest.z + Math.sin(a) * d, true, FACTION.horde);
  }
  const src = nests[0];
  if (h && src) h.lane = { src: src.id, x: src.x * 0.6, z: src.z * 0.6, len: 0, d: Math.hypot(src.x, src.z) * 0.4 };
}

/** One sim step with events drained, as the game loop does. */
export function siegeStep(): void {
  simStep(1 / SIM_HZ);
  EV.clear();
}
