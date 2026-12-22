// Rot support buildings. Cache only membership, not completion, health or ground ownership.

import { RAISE } from '../data/horde-buildings.ts';
import { OUTPOST as O } from '../data/siege.ts';
import { E, EV } from '../sim/events.ts';
import { canHit, holds } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { deposit } from '../sim/storage.ts';
import type { Soldier } from '../units/units.ts';
import { cellIdx, gFire, LAYOUT, terrData } from '../world/grid.ts';
import { BLD, type Building } from './buildings.ts';

const posts: Building[] = [];
const nests: Building[] = [];
let version = -1;
let owner: typeof G.siege | undefined;
function refresh(): void {
  if (version === LAYOUT.ver && owner === G.siege) return;
  owner = G.siege;
  version = LAYOUT.ver;
  posts.length = nests.length = 0;
  for (const b of BLD) {
    if (!b.alive) continue;
    if (b.def.key === 'nest' || b.def.key === 'hive') nests.push(b);
    if (b.def.key === 'totem' || b.def.key === 'pit') posts.push(b);
  }
}
const near = (b: Building, x: number, z: number, r: number): boolean => (b.x - x) ** 2 + (b.z - z) ** 2 <= r * r;
export function nearPost(n: Building, key: 'pit' | 'totem'): boolean {
  refresh();
  for (const b of posts) if (b.alive && b.f === n.f && b.def.key === key && near(b, n.x, n.z, O.build)) return true;
  return false;
}
export function canRaise(f: number, key: 'pit' | 'totem', x: number, z: number): boolean {
  refresh();
  let found = false;
  for (const n of nests) {
    if (n.f !== f || !n.done || !n.alive || !near(n, x, z, O.build)) continue;
    if (nearPost(n, key)) return false;
    found = true;
  }
  return found;
}
export function warded(f: number, x: number, z: number): boolean {
  refresh();
  if (!posts.length || !holds(terrData, cellIdx(x, z), f)) return false;
  for (const b of posts)
    if (b.alive && b.done && b.f === f && b.def.key === 'totem' && near(b, x, z, O.aura)) return true;
  return false;
}
/** Defending runners break off to chase siege crews near the assaulted nest. */
export function runnerTarget(soldiers: readonly Soldier[], f: number, x: number, z: number): number {
  refresh();
  for (const b of nests) {
    if (b.f !== f || !b.alive || G.time - b.hitT > RAISE.threatT || !near(b, x, z, O.watch)) continue;
    for (const s of soldiers)
      if (s.alive && s.def.key === 'mortar' && canHit(f, s.f) && near(b, s.x, s.z, O.watch)) return s.slot;
  }
  return -1;
}
function history(id: number) {
  G.siege.history[id] ??= { times: [], watch: -O.memory - 1 };
  return G.siege.history[id];
}
export function watched(n: Building, seen: boolean): boolean {
  const h = history(n.id);
  if (seen) h.watch = G.time;
  return G.time - h.watch <= O.memory;
}
export function fedNest(n: Building): boolean {
  const t = history(n.id).times;
  return t.length === O.deaths && G.time - t[0] <= O.window;
}
function record(n: Building): void {
  const t = history(n.id).times;
  if (t.length === O.deaths) t.shift();
  t.push(G.time);
}
/** Count each casualty once. Only the first eligible pit spends it. */
export function casualty(x: number, z: number, burning: boolean): boolean {
  refresh();
  for (const n of nests) if (n.alive && n.done && near(n, x, z, O.aura)) record(n);
  if (burning || !posts.length || gFire[cellIdx(x, z)]) return false;
  for (const b of posts) {
    if (!b.alive || !b.done || b.def.key !== 'pit' || !near(b, x, z, O.aura)) continue;
    G.siege.meals[b.id] ??= [];
    const t = G.siege.meals[b.id];
    while (t.length && G.time - t[0] >= O.period) t.shift();
    if (t.length >= O.limit) continue;
    t.push(G.time);
    deposit(b.f, 'essence', 1);
    salvage(b.f, x, z);
    return true;
  }
  return false;
}
function salvage(f: number, x: number, z: number) {
  const yard = BLD.find((o) => o.alive && o.done && o.f === f && o.def.key === 'R05' && near(o, x, z, O.build));
  if (!yard) return;
  if (!deposit(f, 'bone', 1)) return;
  EV.emit(E.siteFed, yard.x, 0, yard.z, 0, yard.id);
}
