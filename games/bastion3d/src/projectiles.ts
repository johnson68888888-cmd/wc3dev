// Projectiles (arrows, ballista bolts): flight toward a zombie, hit or splash on arrival. Sim only.
import { createPacked, lerp, type Packed, type PackedSave, type PackedSchema } from '@wc3dev/core';
import { E, EV } from './events.ts';
import { Z, zDamage, zDamageArea } from './zombies.ts';

export const PROJ_MAX = 600;
/** Height every projectile lands at. */
const HIT_Y = 1;
const F = Float64Array;
const P_COLS = {
  /** start, target and current position; o* = position one step ago (the view orients arrows with it) */
  sx: F,
  sy: F,
  sz: F,
  tx: F,
  tz: F,
  x: F,
  y: F,
  z: F,
  ox: F,
  oy: F,
  oz: F,
  /** target zombie row and id (the row may be reused) */
  zi: Int32Array,
  zid: Int32Array,
  spd: F,
  arc: F,
  /** flight progress 0..1 */
  t: F,
  dmg: F,
  splash: F,
  scale: F,
} as const satisfies PackedSchema;
export type ProjSave = PackedSave<typeof P_COLS>;
/** Projectiles in flight: packed rows 0..P.n-1. */
export const P: Packed<typeof P_COLS> = createPacked(P_COLS, PROJ_MAX);

export interface ProjOpts {
  spd?: number;
  arc?: number;
  splash?: number;
  scale?: number;
  sound?: boolean;
}

const targetAlive = (i: number): boolean => {
  const zi = P.zi[i] as number;
  return zi < Z.n && Z.id[zi] === P.zid[i] && (Z.state[zi] as number) < 2;
};

export function fireProj(sx: number, sy: number, sz: number, zi: number, dmg: number, o: ProjOpts = {}): void {
  const i = P.add();
  if (i < 0) return;
  const tx = Z.x[zi] as number;
  const tz = Z.z[zi] as number;
  const dist = Math.hypot(tx - sx, tz - sz) + 0.01;
  const scale = o.scale ?? 1;
  P.sx[i] = sx;
  P.x[i] = sx;
  P.ox[i] = sx;
  P.sy[i] = sy;
  P.y[i] = sy;
  P.oy[i] = sy;
  P.sz[i] = sz;
  P.z[i] = sz;
  P.oz[i] = sz;
  P.tx[i] = tx;
  P.tz[i] = tz;
  P.zi[i] = zi;
  P.zid[i] = Z.id[zi] as number;
  P.spd[i] = o.spd ?? 38;
  P.arc[i] = o.arc ?? Math.min(2.5, dist * 0.08);
  P.t[i] = 0;
  P.dmg[i] = dmg;
  P.splash[i] = o.splash ?? 0;
  P.scale[i] = scale;
  if (o.sound !== false) EV.emit(E.projFired, sx, sy, sz, scale);
}

/** Moves projectile i one step; true when it arrived. */
function fly(i: number, dt: number): boolean {
  if (targetAlive(i)) {
    P.tx[i] = Z.x[P.zi[i] as number] as number;
    P.tz[i] = Z.z[P.zi[i] as number] as number;
  }
  const sx = P.sx[i] as number;
  const sz = P.sz[i] as number;
  const tx = P.tx[i] as number;
  const tz = P.tz[i] as number;
  const d = Math.hypot(tx - sx, tz - sz) + 0.01;
  const pt = (P.t[i] as number) + (dt * (P.spd[i] as number)) / Math.max(d, 1);
  P.t[i] = pt;
  const t = Math.min(1, pt);
  P.ox[i] = P.x[i] as number;
  P.oy[i] = P.y[i] as number;
  P.oz[i] = P.z[i] as number;
  P.x[i] = lerp(sx, tx, t);
  P.z[i] = lerp(sz, tz, t);
  P.y[i] = lerp(P.sy[i] as number, HIT_Y, t) + (P.arc[i] as number) * Math.sin(Math.PI * t);
  return pt >= 1;
}

/** Moves every projectile; arrivals deal damage and are removed (swap with the last, order is still seeded). */
export function stepProjs(dt: number): void {
  for (let i = P.n - 1; i >= 0; i--) {
    if (!fly(i, dt)) continue;
    const x = P.x[i] as number;
    const z = P.z[i] as number;
    const splash = P.splash[i] as number;
    if (splash > 0) {
      zDamageArea(x, z, splash, P.dmg[i] as number);
      EV.emit(E.splash, x, 0, z, splash);
    } else if (targetAlive(i)) zDamage(P.zi[i] as number, P.dmg[i] as number);
    P.remove(i);
  }
}
