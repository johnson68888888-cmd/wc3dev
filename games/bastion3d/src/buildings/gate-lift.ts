// Both the temporary bars and the articulated portcullis follow friendly passage.
import { isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { Building } from './buildings.ts';

let onGateMove: ((b: Building, open: boolean) => void) | undefined;
export function hearGates(play: (b: Building, open: boolean) => void): void {
  onGateMove = play;
}
const lifts = new WeakMap<Building, { until: number; y: number; open: boolean }>();
function passage(b: Building) {
  if (b.def.key === 'D02') {
    const n = zGather(b.x, b.z, 3);
    const hits = zHits();
    for (let k = 0; k < n; k++) if (Z.f[hits[k]] === b.f && Z.state[hits[k]] === ZSTATE.active) return true;
    return false;
  }
  for (const s of SOL) if (s.alive && isAlly(b.f, s.f) && (s.x - b.x) ** 2 + (s.z - b.z) ** 2 <= 9) return true;
  return false;
}
export function gateLift(b: Building, dt: number): number {
  let state = lifts.get(b);
  if (!state) {
    state = { until: -1, y: 0, open: false };
    lifts.set(b, state);
  }
  if (passage(b)) state.until = G.time + 1.5;
  const open = state.until > G.time;
  if (open !== state.open) {
    state.open = open;
    if (b.seen) onGateMove?.(b, open);
  }
  state.y = Math.min(1, Math.max(0, state.y + (open ? 1 : -1) * dt * 4));
  return state.y;
}
