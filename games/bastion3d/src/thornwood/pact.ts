// The allied stag uses his existing cast shapes against the horde. Count targets in one pass even in a dense wave.
import { SPELL_ATK } from '../data/damage.ts';
import { CROWN_STAG } from '../data/lords.ts';
import { HORN_RUSH, inBite, STAG_CAST, STAG_CASTS, THORN_BLOOM, THORN_TIDE } from '../data/thornwood-skills.ts';
import { canHit } from '../sim/faction.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { shoveZombie, zDamage } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zBoss, zGather, zHits, zId } from '../zombies/zombies.ts';
import type { StagState } from './stag-state.ts';

/** Seconds after the strike at which skill k reaches a point `x` to his left and `z` ahead of where he cast it;
 *  infinite outside its area. */
export function reachedAt(k: number, x: number, z: number, run: number): number {
  if (k === STAG_CAST.bloom) {
    const d = Math.hypot(x, z);
    return d <= THORN_BLOOM.radius ? (THORN_BLOOM.wave * d) / THORN_BLOOM.radius : Number.POSITIVE_INFINITY;
  }
  if (k === STAG_CAST.tide) {
    const u = (z - THORN_TIDE.near) / (THORN_TIDE.far - THORN_TIDE.near);
    return Math.abs(x) <= THORN_TIDE.half && u >= 0 && u <= 1 ? THORN_TIDE.wave * u : Number.POSITIVE_INFINITY;
  }
  const u = (z - HORN_RUSH.chest) / run;
  return Math.abs(x) <= HORN_RUSH.half && u >= -HORN_RUSH.chest / run && u <= 1
    ? HORN_RUSH.dash * Math.max(0, u)
    : Number.POSITIVE_INFINITY;
}

const enemy = (c: StagState, i: number): boolean => Z.state[i] !== ZSTATE.dying && canHit(c.f, Z.f[i]);

export function stagChoice(c: StagState, yaw: number, run: number): number {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const n = zGather(c.x, c.z, THORN_TIDE.far + 1);
  const hits = zHits();
  const { bloom, tide, rush } = STAG_CAST;
  let near = 0;
  let line = 0;
  let lane = 0;
  for (let q = 0; q < n; q++) {
    const i = hits[q];
    if (!enemy(c, i)) continue;
    const dx = Z.x[i] - c.x;
    const dz = Z.z[i] - c.z;
    const x = dx * cos - dz * sin;
    const z = dx * sin + dz * cos;
    if (Number.isFinite(reachedAt(bloom, x, z, 0))) near++;
    if (Number.isFinite(reachedAt(tide, x, z, 0))) line++;
    if (run && Number.isFinite(reachedAt(rush, x, z, run))) lane++;
  }
  return chooseReady(c, near, line, lane);
}
function chooseReady(c: StagState, near: number, line: number, lane: number): number {
  const { bloom, tide, rush } = STAG_CAST;
  if (!c.wait[bloom] && near >= STAG_CASTS[bloom].crowd) return bloom;
  if (!c.wait[tide] && line >= STAG_CASTS[tide].crowd) return tide;
  return !c.wait[rush] && lane >= STAG_CASTS[rush].crowd ? rush : -1;
}

export function strikeHorde(c: StagState, k: number, from: number, to: number): void {
  const m = c.marks[k];
  const sin = Math.sin(m.yaw);
  const cos = Math.cos(m.yaw);
  const n = zGather(m.x, m.z, THORN_TIDE.far + 1);
  const hits = zHits();
  for (let q = 0; q < n; q++) {
    const i = hits[q];
    if (!enemy(c, i)) continue;
    const dx = Z.x[i] - m.x;
    const dz = Z.z[i] - m.z;
    const x = dx * cos - dz * sin;
    const z = dx * sin + dz * cos;
    const at = reachedAt(k, x, z, m.run);
    if (at <= from || at > to || c.struck.includes(zId(i))) continue;
    c.struck.push(zId(i));
    hit(c, i, k, x, z);
  }
}
function hit(c: StagState, i: number, k: number, x: number, z: number): void {
  const m = c.marks[k];
  const dx = Z.x[i] - m.x;
  const dz = Z.z[i] - m.z;
  const d = STAG_CASTS[k];
  if (zDamage(i, CROWN_STAG.dmg * d.mul, SPELL_ATK, false, true) || zBoss(i)) return;
  if (d.daze) zStatusAdd(i, 'stun', d.daze + (inBite(z) ? THORN_TIDE.bite.daze : 0));
  if (d.sunder) {
    c.broken.push(zId(i));
    c.breakUntil = m.at + HORN_RUSH.dash + d.sunderTime;
  }
  if (!d.knock) return;
  const side = x < 0 ? -d.knock : d.knock;
  const outward = d.knock / (Math.hypot(dx, dz) || 1);
  if (k === STAG_CAST.rush) shoveZombie(i, side * Math.cos(m.yaw), -side * Math.sin(m.yaw), d.knock);
  else shoveZombie(i, dx * outward, dz * outward, d.knock);
}
