// Keep both gate mouths and all the hatchery exits open. Repairs and the factory reserve come first.

import { BLD, footprint } from '../buildings/buildings.ts';
import { buildCheck } from '../buildings/tech.ts';
import { BATTERY as B } from '../data/batteries.ts';
import { BDEF } from '../data/buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { STORAGE as S } from '../data/storage.ts';
import { G, wallet } from '../sim/game-state.ts';
import type { Rampart } from './horde-industry-state.ts';
import { safePerimeter } from './horde-space.ts';
import { HORDE_F as H, hordeTier } from './horde-state.ts';
import { colonySurplus } from './horde-stock.ts';
import { issue } from './issue.ts';

type Gun = 'D03' | 'D04' | 'D05';
function raise(x: number, z: number, key: Gun) {
  const def = BDEF[key];
  if (wallet(H).essence < (def.essence ?? 0) + B.stock[hordeTier()]) return false;
  const p = footprint(def, x, z);
  if (buildCheck(H, def, p) || !safePerimeter(key, p)) return false;
  return !issue({ t: 'build', f: H, key, x: p.cx, z: p.cz });
}
function post(x: number, z: number, order: readonly Gun[]) {
  if (BLD.some((b) => b.alive && b.f === H && b.def.range && Math.hypot(x - b.x, z - b.z) < B.clearance)) return false;
  for (const k of order) if (raise(x, z, k)) return true;
  return false;
}

function coverNest(turn: number) {
  const nests = BLD.filter((b) => b.alive && b.done && b.f === H && (b.def.key === 'nest' || b.def.key === 'hive'));
  if (!nests.length) return false;
  const base = nests[turn % nests.length];
  const guns = BLD.filter(
    (b) => b.alive && b.f === H && b.def.range && Math.hypot(b.x - base.x, b.z - base.z) < B.remote,
  );
  if (guns.length >= B.shield) return false;
  for (const j of B.flanks) {
    const dir = ((turn + j) * Math.PI) / 4;
    const r = base.def.w / 2 + B.offset;
    if (
      post(
        base.x + r * Math.cos(dir),
        base.z + r * Math.sin(dir),
        turn % 2 ? ['D05', 'D03', 'D04'] : ['D04', 'D03', 'D05'],
      )
    )
      return true;
  }
  return false;
}

function gunsFor(s: number, rear: boolean): Gun[] {
  return rear ? ['D05', 'D03'] : s < 0 ? ['D04', 'D03'] : ['D03', 'D05'];
}
function flank(line: Rampart, s: number, rear: boolean) {
  const v = line.vertical;
  const a = line.court;
  const direction = a ? Math.sign(v ? line.x - a.x : line.z - a.z) : 1;
  const wing = line.foregate ? I.bastion : line.wing;
  const lateral = s * (wing + B.offset + Number(rear));
  const guns = gunsFor(s, rear);
  for (const delta of B.flanks) {
    const longitudinal = direction * ((rear ? -line.wing : B.offset) + delta);
    const x = line.x + (v ? longitudinal : lateral);
    const z = line.z + (v ? lateral : longitudinal);
    if (post(x, z, guns)) return true;
  }
  return false;
}

export function defendColony(line: Rampart | null): void {
  const guns = BLD.filter((b) => b.f === H && b.alive && b.def.range);
  if (guns.length >= B.horde[hordeTier()] + (colonySurplus() ? S.hordeGuns : 0)) return;
  const turn = Math.floor(G.time / I.wallRetry);
  if (!line) {
    coverNest(turn);
    return;
  }
  if (turn % B.spread === 0 && coverNest(Math.floor(turn / B.spread))) return;
  const sign = turn % 2 ? 1 : -1;
  for (const s of [sign, -sign]) if (flank(line, s, guns.length >= B.fallback && turn % 2 === 0)) return;
  coverNest(turn);
}
