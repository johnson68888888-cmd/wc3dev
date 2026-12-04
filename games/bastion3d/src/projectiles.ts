// Projectiles (arrows, ballista bolts): flight toward a zombie, hit or splash on arrival. Sim only.
import { lerp } from '@wc3dev/core';
import { E, EV } from './events.ts';
import { Z, zDamage, zDamageArea } from './zombies.js';

export const PROJ_MAX = 600;
export interface Proj {
  /** start, target and current position; o* = position one step ago (the view orients arrows with it) */
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  ty: number;
  tz: number;
  x: number;
  y: number;
  z: number;
  ox: number;
  oy: number;
  oz: number;
  /** target zombie slot and id (the slot may be reused) */
  zi: number;
  zid: number;
  spd: number;
  arc: number;
  /** flight progress 0..1 */
  t: number;
  dmg: number;
  splash: number;
  scale: number;
}
export interface ProjOpts {
  spd?: number;
  arc?: number;
  splash?: number;
  scale?: number;
  sound?: boolean;
}
export const projs: Proj[] = [];

const targetAlive = (p: Proj): boolean => p.zi < Z.n && Z.id[p.zi] === p.zid && (Z.state[p.zi] as number) < 2;

export function fireProj(sx: number, sy: number, sz: number, zi: number, dmg: number, o: ProjOpts = {}): void {
  if (projs.length >= PROJ_MAX) return;
  const tx = Z.x[zi] as number;
  const tz = Z.z[zi] as number;
  const dist = Math.hypot(tx - sx, tz - sz) + 0.01;
  const scale = o.scale ?? 1;
  projs.push({
    sx,
    sy,
    sz,
    tx,
    ty: 1,
    tz,
    x: sx,
    y: sy,
    z: sz,
    ox: sx,
    oy: sy,
    oz: sz,
    zi,
    zid: Z.id[zi] as number,
    spd: o.spd ?? 38,
    arc: o.arc ?? Math.min(2.5, dist * 0.08),
    t: 0,
    dmg,
    splash: o.splash ?? 0,
    scale,
  });
  if (o.sound !== false) EV.emit(E.projFired, sx, sy, sz, scale);
}

/** Moves every projectile; arrivals deal damage and are removed (swap with the last, order is still seeded). */
export function stepProjs(dt: number): void {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i] as Proj;
    if (targetAlive(p)) {
      p.tx = Z.x[p.zi] as number;
      p.tz = Z.z[p.zi] as number;
    }
    const d = Math.hypot(p.tx - p.sx, p.tz - p.sz) + 0.01;
    p.t += (dt * p.spd) / Math.max(d, 1);
    const t = Math.min(1, p.t);
    p.ox = p.x;
    p.oy = p.y;
    p.oz = p.z;
    p.x = lerp(p.sx, p.tx, t);
    p.z = lerp(p.sz, p.tz, t);
    p.y = lerp(p.sy, p.ty, t) + p.arc * Math.sin(Math.PI * t);
    if (p.t < 1) continue;
    if (p.splash > 0) {
      zDamageArea(p.x, p.z, p.splash, p.dmg);
      EV.emit(E.splash, p.x, 0, p.z, p.splash);
    } else if (targetAlive(p)) zDamage(p.zi, p.dmg, p.x, p.z);
    projs[i] = projs[projs.length - 1] as Proj;
    projs.pop();
  }
}
