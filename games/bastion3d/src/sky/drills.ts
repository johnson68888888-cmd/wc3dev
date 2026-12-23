// What the lab asks of a machine: its own mind, or one motion over and over.
import type { Fighter } from './fighter.ts';

/** `move1`..: the emperor's great moves in their order; `wake` and `turn`: how he rises, and how he changes. */
export type SkyDrill =
  'free' | 'idle' | 'walk' | 'blow' | 'skill' | 'hurt' | 'fall' | 'wake' | 'turn' | `move${1 | 2 | 3 | 4}`;

/** Round and round its post. */
function patrol(f: Fighter, dt: number): void {
  const { x, z } = f.home;
  const on = 0.5 + f.def.speed * 0.05;
  const turn = Math.hypot(f.x - x, f.z - z) < 1 ? 0 : Math.atan2(f.z - z, f.x - x) + on;
  f.go(x + Math.cos(turn) * 7, z + Math.sin(turn) * 7, dt);
}
function every(f: Fighter, seconds: number, clip: string, dt: number): void {
  f.back(dt);
  if (f.t > seconds) f.begin(clip);
}
const great = (f: Fighter, dt: number) => f.practise('skill', dt);
export const DRILLS: Partial<Record<SkyDrill, (f: Fighter, dt: number) => void>> = {
  idle: (f, dt) => f.back(dt),
  walk: patrol,
  blow: (f, dt) => f.practise('blow', dt),
  skill: (f, dt) => f.practise('skill', dt),
  wake: (f) => {
    if (f.t > 1.4) f.begin('Sleep');
  },
  move1: great,
  move2: great,
  move3: great,
  move4: great,
  hurt: (f, dt) => every(f, 1.1, 'Hurt', dt),
  fall: (f, dt) => every(f, 1.4, 'Death', dt),
};
