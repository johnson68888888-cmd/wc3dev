// A game's particle pools built from one table (`pointPools`): one sprite and motion per row, stepped together.
import * as THREE from 'three/webgpu';
import { BurstQueue } from './burst-queue.ts';
import {
  CALM,
  FLAT,
  type Motion,
  makePoints,
  motion,
  type Points,
  type Relief,
  stepPoints,
  type WindVel,
} from './particles.ts';

/** One pool of a `pointPools` table: size, colour (may exceed 1 for bloom), blending and motion. */
export interface PoolDef {
  n: number;
  color: readonly [number, number, number];
  blending: THREE.Blending;
  motion: Motion;
  /** Full pools may postpone radial bursts with immutable shapes until the next step or direct emit. */
  batch?: boolean;
}

/** A game's particle pools, built from one table: add `group` to the scene, `step(dt, t)` each frame; particles stop
 *  on `relief` (flat ground at 0 if absent); pools with `motion.wind` drift along `wind`. */
export interface PointPools<K extends string> {
  readonly pools: Record<K, Points>;
  readonly group: THREE.Group;
  step(dt: number, t: number): void;
  clear(): void;
}

export function pointPools<K extends string>(
  defs: Readonly<Record<K, PoolDef>>,
  relief: Relief = FLAT,
  wind: WindVel = CALM,
): PointPools<K> {
  const group = new THREE.Group();
  const list = (Object.entries(defs) as [K, PoolDef][]).map(([k, d]) => {
    const ps = makePoints(d.n, new THREE.Color(...d.color), d.blending);
    if (d.batch) ps.pending = new BurstQueue(d.n);
    group.add(ps.sprite);
    return [k, ps, motion(d.motion)] as const;
  });
  const pools = Object.fromEntries(list.map(([k, ps]) => [k, ps])) as Record<K, Points>;
  const step = (dt: number, t: number): void => {
    for (const [, ps, o] of list) stepPoints(ps, dt, o, t, relief, wind);
  };
  const clear = (): void => {
    for (const [, ps] of list) {
      if (ps.pending) ps.pending.count = 0;
      ps.cur = ps.live = ps.sprite.count = 0;
      ps.sprite.visible = false;
    }
  };
  return { pools, group, step, clear };
}
