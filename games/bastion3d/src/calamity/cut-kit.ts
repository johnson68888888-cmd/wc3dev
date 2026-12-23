// What the blows of both forms of the fallen emperor are made of: strips ahead, runs along them, and whom they are
// worth.
import { FACETS } from '../data/calamity-eclipse.ts';
import { after } from './arena.ts';
import type { FallenEmperor } from './eclipse.ts';
import { type Prey, preyNear } from './prey.ts';
import { inStrip } from './strip.ts';

export const who = (p: Prey): object => p.s ?? p.b ?? p;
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
/** Runs along the strip ahead of (x, z) in four stretches, out or back; each body is met once. */
export function run(
  m: FallenEmperor,
  way: { from: number; to: number; half: number; over: number; back?: boolean },
  strike: (p: Prey) => void,
  wait = 0,
  yaw = m.yaw,
  x = m.x,
  z = m.z,
): void {
  const met = new Set<object>();
  const step = (way.to - way.from) / 4;
  for (let i = 0; i < 4; i++)
    after(m, wait + (way.over * (i + 0.5)) / 4, () => {
      const near = way.from + step * (way.back ? 3 - i : i);
      for (const p of preyNear(x, z, way.to + 2)) {
        if (met.has(who(p)) || !inStrip(p, x, z, yaw, near, near + step, way.half)) continue;
        met.add(who(p));
        strike(p);
      }
    });
}
const WORTH = { man: 1, hero: 3, giant: 3, wall: 0.6 } as const;
export const worth = (list: Prey[]): number => list.reduce((n, p) => n + WORTH[p.kind], 0);
