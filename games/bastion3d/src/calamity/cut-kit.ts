// What the blows of both forms of the fallen emperor are made of: strips ahead, runs along them, and whom they are
// worth.
import { ECLIPSE, FACETS, NIGHT_RIFT } from '../data/calamity-eclipse.ts';
import { REAP } from '../data/calamity-sun.ts';
import { after, deed } from './arena.ts';
import type { FallenEmperor } from './eclipse.ts';
import { mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';

const { dmg: D } = ECLIPSE;
/** The first blow of a cast that meets somebody lights a facet. */
export function lightFacet(m: FallenEmperor, met: number): void {
  if (met) m.facets = Math.min(FACETS.full, m.facets + 1);
}
export const ahead = (m: FallenEmperor, from: number, to: number, half: number): Prey[] =>
  preyNear(m.x, m.z, to + 2).filter((p) => inStrip(p, m.x, m.z, m.yaw, from, to, half));
/** Away from the line ahead of (x, z), to the side p is on: 1 his right, -1 his left. */
export function flankOf(p: Prey, x: number, z: number, yaw: number): number {
  return (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw) > 0 ? -1 : 1;
}
/** What a run does to each body it meets; `wide`: how much greater than usual the cast is. */
const STRIKES = {
  rift(p) {
    tossPrey(p, 2);
    mangle(p, D * NIGHT_RIFT.share);
  },
  crumble: (p) => void mangle(p, D * NIGHT_RIFT.burst),
  crescent(p, yaw, wide) {
    throwPrey(p, Math.sin(yaw), Math.cos(yaw), 1.6);
    mangle(p, D * REAP.share * wide);
  },
  embers: (p) => void mangle(p, D * REAP.burns.share),
} as const satisfies Record<string, (p: Prey, yaw: number, wide: number) => void>;
type Strike = keyof typeof STRIKES;
interface Lane {
  x: number;
  z: number;
  yaw: number;
  half: number;
  wide: number;
  strike: Strike;
  /** Whom the run has met already. */
  met: Set<number>;
}
const stretch = deed('cut-stretch', (_m: FallenEmperor, lane: Lane, near: number, long: number) => {
  const { x, z, yaw, half, wide, met } = lane;
  for (const p of preyNear(x, z, near + long + 2)) {
    if (met.has(p.key) || !inStrip(p, x, z, yaw, near, near + long, half)) continue;
    met.add(p.key);
    STRIKES[lane.strike](p, yaw, wide);
  }
});
/** Runs along the strip ahead of him in four stretches; each body is met once. */
export function run(
  m: FallenEmperor,
  way: { from: number; to: number; half: number; over: number },
  strike: Strike,
  wait = 0,
  wide = 1,
): void {
  const { x, z, yaw } = m;
  const lane: Lane = { x, z, yaw, half: way.half, wide, strike, met: new Set() };
  const long = (way.to - way.from) / 4;
  for (let i = 0; i < 4; i++) after(m, wait + (way.over * (i + 0.5)) / 4, stretch, lane, way.from + long * i, long);
}
const WORTH = { man: 1, hero: 3, giant: 3, wall: 0.6 } as const;
export const worth = (list: Prey[]): number => list.reduce((n, p) => n + WORTH[p.kind], 0);
