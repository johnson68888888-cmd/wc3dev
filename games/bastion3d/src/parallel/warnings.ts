// A delayed strike is recycled and can have a different victim within a single step.
// Encode the current list of visible telegraphs, in order, in the same transferable as units.
import { ATTACK_TYPES } from '../data/damage.ts';
import { G } from '../sim/game-state.ts';
import type { TroopBlow } from '../units/troop-state.ts';
import type { BattleTape } from './tape.ts';

const WIDTH = 13;
export function writeWarnings(t: BattleTape): number {
  const q = G.troopWar.queue;
  const start = t.position();
  const v = t.reserve(WIDTH * q.length);
  let i = start;
  for (const p of q) {
    if (p.type !== 'burst' || !p.seconds) continue;
    v[i++] = p.at;
    v[i++] = p.f;
    v[i++] = p.x;
    v[i++] = p.z;
    v[i++] = p.yaw;
    v[i++] = p.victim;
    v[i++] = p.dmg;
    v[i++] = ATTACK_TYPES.indexOf(p.atk);
    v[i++] = p.targets;
    v[i++] = p.radius;
    v[i++] = p.push;
    v[i++] = p.halfWidth;
    v[i++] = p.seconds;
  }
  t.seek(i);
  return (i - start) / WIDTH;
}

export function readWarnings(t: BattleTape, count: number): void {
  const q = G.troopWar.queue;
  let i = t.position();
  const v = t.reserve(WIDTH * count);
  for (let k = 0; k < count; k++) {
    q[k] ??= {
      type: 'burst',
      at: 0,
      f: 0,
      x: 0,
      z: 0,
      yaw: 0,
      victim: 0,
      dmg: 0,
      atk: 'normal',
      targets: 0,
      radius: 0,
      push: 0,
      halfWidth: 0,
      seconds: 0,
    };
    const p = q[k];
    p.type = 'burst';
    p.at = v[i++];
    p.f = v[i++] as TroopBlow['f'];
    p.x = v[i++];
    p.z = v[i++];
    p.yaw = v[i++];
    p.victim = v[i++] as TroopBlow['victim'];
    p.dmg = v[i++];
    p.atk = ATTACK_TYPES[v[i++]];
    p.targets = v[i++];
    p.radius = v[i++];
    p.push = v[i++];
    p.halfWidth = v[i++];
    p.seconds = v[i++];
  }
  q.length = count;
  t.seek(i);
}
