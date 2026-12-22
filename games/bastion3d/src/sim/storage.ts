// Capacity is derived from completed structures. Do not erase stock on a breach or on loading.
import { BLD } from '../buildings/roster.ts';
import type { ResKey } from '../data/factions.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { STORAGE } from '../data/storage.ts';
import { LAYOUT } from '../world/grid.ts';
import { FLOW_F, HUMAN } from './faction.ts';
import { G, wallet } from './game-state.ts';

let owner: typeof G.siege | undefined;
let version = -1;
let human = 0;
let colony = 0;
function recount() {
  human = colony = 0;
  for (const b of BLD) {
    if (!b.alive || !b.done) continue;
    if (b.f === HUMAN && b.def.key === 'warehouse') human++;
    if (b.f === FLOW_F && b.def.key === 'R04') colony++;
  }
}
export function depots(f: number): number {
  if (version !== LAYOUT.ver || owner !== G.siege) {
    owner = G.siege;
    version = LAYOUT.ver;
    recount();
  }
  return f === HUMAN ? human : f === FLOW_F ? colony : 0;
}
export function stockLimit(f: number, k: ResKey): number {
  if (f === HUMAN && (k === 'gold' || k === 'wood')) {
    const [base, extra] = STORAGE[k];
    return base + extra * depots(f);
  }
  if (f !== FLOW_F || !G.factions[f].horde?.full) return Number.POSITIVE_INFINITY;
  if (k !== 'essence' && k !== 'bone' && k !== 'soul') return Number.POSITIVE_INFINITY;
  const i = k === 'essence' ? 0 : k === 'bone' ? 1 : 2;
  return INDUSTRY.cap[i] + depots(f) * INDUSTRY.store[i];
}
export const spaceFor = (f: number, k: ResKey): number => Math.max(0, stockLimit(f, k) - wallet(f)[k]);
export const fullness = (f: number, k: ResKey): number => wallet(f)[k] / stockLimit(f, k);
export function deposit(f: number, k: ResKey, n: number): number {
  const accepted = Math.min(spaceFor(f, k), n);
  wallet(f)[k] += accepted;
  return accepted;
}
