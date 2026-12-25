// Play through normal waves with the scripted defender. Optional ten-second observations for balance work.

import { expect, test } from 'vitest';
import { observation, writeTimeline } from '../../tools/horde-report.ts';
import { HORDE_F, horde } from '../ai/horde-state.ts';
import { BLD } from '../buildings/buildings.ts';
import { HOST } from '../data/legion.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { fDist, fNext } from '../world/flow.ts';
import { cellIdx, gBld, gBlock } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { playGame } from './playtest.ts';

test('paid development under campaign pressure', () => {
  const roles = new Set<string>();
  const facilities = new Set<string>();
  let bosses = 0;
  const timeline: string[] = [];
  const diff = Number(process.env.HORDE_DIFF ?? 1);
  const map =
    MAP_PRESETS.find((p) => p.id === process.env.HORDE_MAP)?.map ??
    (process.env.HORDE_LUSH ? { ...DEFAULT_MAP, size: 'vast' as const, trees: 'lush' as const } : DEFAULT_MAP);
  function inspect() {
    if (G.step === 1 && process.env.HORDE_WALL) fortify();
    if (G.step % SIM_HZ) return;
    const r = horde()?.industry;
    if (!r) throw Error('missing horde');

    bosses = Math.max(bosses, r.live.filter(Boolean).length);
    readRoles(facilities, roles);

    if (process.env.HORDE_WATCH && G.step % (SIM_HZ * 10) === 0) timeline.push(observation(r, bosses, [...roles]));
  }
  const rules = process.env.HORDE_RICH
    ? {
        ...DEFAULT_RULES,
        startGold: 2500,
        startWood: process.env.HORDE_WALL ? 1500 : DEFAULT_RULES.startWood,
        incomeMul: 3,
        buildSpeed: 2,
        zombieHp: 0.5,
      }
    : DEFAULT_RULES;
  const result = playGame(Number(process.env.HORDE_SEED ?? 3), diff, 'watcher', map, inspect, rules);
  if (result.end === 'timeout') blocked();
  if (process.env.HORDE_WATCH) writeTimeline(timeline, result);
  console.log(result.end, result.time, result.wave, bosses, [...facilities], [...roles]);
  expect(result.end).not.toBe('timeout');
  expect(facilities.has('R01')).toBe(true);
  expect(roles.size).toBeGreaterThan(0);
}, 180000);

function blocked() {
  let n = 0;
  for (let i = 0; i < Z.n && n < 8; i++)
    if (Z.wave[i]) {
      const c = cellIdx(Z.x[i], Z.z[i]);
      const nx = fNext[c];
      console.log(
        'blocked',
        Z.id[i],
        Z.host[i],
        Z.x[i],
        Z.z[i],
        Z.tgt[i],
        Z.sq[i],
        gBlock[c],
        BLD[gBld[c]]?.def.key,
        fDist[c],
        nx,
        gBlock[nx],
        BLD[gBld[nx]]?.def.key,
      );
      n++;
    }
}

// An actual player builds a perimeter, leaving four doorways. Unaffordable or blocked orders are rejected normally.
function fortify() {
  for (let k = -12; k <= 12; k++) {
    if (Math.abs(k) < 2) continue;
    for (const [x, z] of [
      [12, k],
      [-12, k],
      [k, 12],
      [k, -12],
    ])
      command({ t: 'build', key: 'wall', x: x + G.campX, z: z + G.campZ });
  }
}

function readRoles(facilities: Set<string>, roles: Set<string>) {
  for (const b of BLD) if (b.f === HORDE_F && b.done) facilities.add(b.def.key);
  for (let i = 0; i < Z.n; i++)
    if (Z.host[i]) {
      const role = HOST[Z.host[i] - 1];
      // the prelate and the brood mother come with the waves and the nests
      if (!role.site) continue;
      if (!facilities.has(role.site)) throw Error(role.site);
      roles.add(role.id);
    }
}
