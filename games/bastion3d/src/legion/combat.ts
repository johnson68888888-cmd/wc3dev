// A cast locks its bearing when the actor plants its feet. Damage follows the rig's contact samples.
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { beyond } from '../data/girth.ts';
import { HOST, type HostState, hostDamage, type Strike, strikeDistance } from '../data/legion.ts';
import { ZT } from '../data/zombies.ts';
import { frostArmorHit } from '../heroes/lich-skills.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { dazeSoldier, shoveSoldier } from '../units/ailments.ts';
import { blowOn } from '../units/combat-stats.ts';
import { edgeDist } from '../units/foe-target.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { faceX, faceZ } from '../zombies/siege-cast.ts';
import { zBldPow, zPow } from '../zombies/zombie-power.ts';
import { Z } from '../zombies/zombies.ts';

export function hostStart(i: number, s: Soldier | null, b: Building | null): void {
  const state = G.cohorts[Z.id[i]];
  const unit = HOST[Z.host[i] - 1];
  if (!s && !b) return;
  const dx = (s ? s.x : b ? faceX(i, b) : 0) - Z.x[i];
  const dz = (s ? s.z : b ? faceZ(i, b) : 0) - Z.z[i];
  const d = Math.hypot(dx, dz);
  if (d > unit.range + 0.05 + (s ? beyond(s.def.key) : 0)) return;
  const next = state.ready.findLastIndex((at, j) => j < unit.moves.length && G.time >= at);
  const move = unit.moves[Math.max(0, next)];
  state.move = Math.max(0, next);
  state.ready[state.move] = G.time + (move.skill.cd ?? 0);
  state.hits.length = 0;
  state.reach = d;
  const first = move.events[0];
  const offset = first.kind === 'strike' || first.kind === 'fist' ? Math.atan2(first.z, first.x) : 0;
  Z.yaw[i] = Math.atan2(dx, dz) + offset;
  Z.mode[i] = ANIM.attack;
  Z.mt[i] = Z.vx[i] = Z.vz[i] = 0;
}
function seen(st: HostState, once: number | undefined, id: number): boolean {
  if (!once) return false;
  const tag = id * 8 + once;
  if (st.hits.includes(tag)) return true;
  st.hits.push(tag);
  return false;
}
function blast(i: number, x: number, z: number, r: number, amount: number): void {
  for (const s of SOL)
    if (s.alive && canHit(Z.f[i], s.f) && (s.x - x) ** 2 + (s.z - z) ** 2 <= r * r)
      blowOn(s, amount * hostDamage(G.diff), 'magic', Z.f[i]);
}
function passive(i: number, state: HostState, s: Soldier, e: Strike): number {
  const code = Z.host[i];
  if (code === 1) {
    if (!seen(state, 7, 0) && ++state.count % 3 === 0) state.after.push({ time: G.time + 0.65, x: s.x, z: s.z });
    return 0;
  }
  if (code > 4) return 0;
  state.marks[s.id] ??= { count: 0, until: 0, tick: 0 };
  const mark = state.marks[s.id];
  if (G.time > mark.until) {
    mark.count = 0;
    mark.tick = G.time + 1;
  }
  mark.until = G.time + (code === 4 ? 3 : 6);
  if (code === 4) {
    const extra = (e.stack ?? 0) * mark.count;
    mark.count = Math.min(3, mark.count + 1);
    return extra;
  }
  if (code === 2 && ++mark.count === 3) {
    mark.count = 0;
    dazeSoldier(s, 1.6);
    return 95;
  }
  if (code === 3) {
    mark.count |= e.head ?? 0;
    if (mark.count === 7) {
      mark.count = 0;
      blast(i, s.x, s.z, 2.4, 115);
    }
  }
  return 0;
}
function effects(i: number, state: HostState): void {
  if (Z.host[i] === 4)
    for (const s of SOL) {
      const m = state.marks[s.id];
      if (!m || !s.alive || G.time < m.tick || m.tick > m.until + 0.001 || !canHit(Z.f[i], s.f)) continue;
      m.tick += 1;
      blowOn(s, m.count * 16 * hostDamage(G.diff), 'magic', Z.f[i]);
    }
  while (state.after.length && state.after[0].time <= G.time) {
    const p = state.after.splice(0, 1)[0];
    blast(i, p.x, p.z, 3, 130);
  }
}
function displace(i: number, s: Soldier, e: Strike, x: number, z: number): void {
  if (e.stop) dazeSoldier(s, e.stop);
  const inward = e.kind === 'shackle' || e.pull;
  const dx = s.x - (inward || e.push ? Z.x[i] : x);
  const dz = s.z - (inward || e.push ? Z.z[i] : z);
  const d = Math.hypot(dx, dz) || 1;
  const throwBy =
    e.kind === 'shackle'
      ? -Math.max(0, d - 4)
      : e.draw
        ? -e.draw * d
        : e.pull
          ? -Math.min(e.pull, d)
          : (e.push ?? e.radial ?? e.lift);
  if (throwBy) shoveSoldier(s, dx / d, dz / d, throwBy);
}
function strike(i: number, st: HostState, e: Strike): void {
  const yaw = Z.yaw[i];
  const si = Math.sin(yaw);
  const co = Math.cos(yaw);
  const x0 = strikeDistance(HOST[Z.host[i] - 1], e, st.reach);
  const x = Z.x[i] + si * x0 - co * e.z;
  const z = Z.z[i] + co * x0 + si * e.z;
  hitTroops(i, st, e, x, z);
  if (e.amount) hitSites(i, st, e, x, z);
}
function validTarget(i: number, s: Soldier): boolean {
  return s.alive && canHit(Z.f[i], s.f) && !(s.def.hero && G.hero.st.windwalk > 0);
}
function hitTroops(i: number, st: HostState, e: Strike, x: number, z: number): void {
  const atk = ZT[Z.type[i]].atkType;
  for (const s of SOL) {
    if (!validTarget(i, s)) continue;
    const d = Math.hypot(s.x - x, s.z - z);
    if ((d > e.r || d <= (e.inner ?? -1)) && !nearSwing(i, s.x, s.z, e)) continue;
    applyContact(i, st, e, x, z, s, atk);
  }
}
function applyContact(
  i: number,
  st: HostState,
  e: Strike,
  x: number,
  z: number,
  s: Soldier,
  atk: (typeof ZT)[number]['atkType'],
): void {
  if (seen(st, e.once, s.id + 1)) return;
  displace(i, s, e, x, z);
  if (!e.amount) return;
  const amount = e.amount + passive(i, st, s, e);
  if (s.alive) blowOn(s, amount * hostDamage(G.diff) * zPow(i), atk, Z.f[i]);
  if (st.move === 0) frostArmorHit(s, i);
}
function hitSites(i: number, st: HostState, e: Strike, x: number, z: number): void {
  const atk = ZT[Z.type[i]].atkType;
  for (const b of BLD) {
    if (!b.alive || !canHit(Z.f[i], b.f)) continue;
    const d = edgeDist(b, x, z);
    if ((d > e.r || d <= (e.inner ?? -1)) && !nearSwing(i, faceX(i, b), faceZ(i, b), e)) continue;
    if (!seen(st, e.once, -b.id - 1))
      bDamage(b, e.amount * hostDamage(G.diff, true) * zBldPow(i, b.def.key, b.lv), atk, Z.f[i]);
  }
}
// The forearm can connect before the fist reaches full extension.
function nearSwing(i: number, x: number, z: number, e: Strike): boolean {
  if (e.kind !== 'strike' && e.kind !== 'fist') return false;
  const unit = HOST[Z.host[i] - 1];
  if (!unit.boss || unit.id === 'F04') return false;
  const dx = x - Z.x[i];
  const dz = z - Z.z[i];
  const d = Math.hypot(dx, dz);
  return d < unit.range && dx * Math.sin(Z.yaw[i]) + dz * Math.cos(Z.yaw[i]) >= 0.75 * d;
}
export function hostStep(i: number, dt: number, stunned: boolean): boolean {
  const state = G.cohorts[Z.id[i]];
  if (!state) return false;
  effects(i, state);
  if (stunned) {
    state.move = -1;
    return false;
  }
  if (state.move < 0) return false;
  const move = HOST[Z.host[i] - 1].moves[state.move];
  const prev = Z.mt[i];
  Z.mt[i] += dt;
  let last = move.duration;
  for (const e of move.events) {
    if (prev < e.time && Z.mt[i] >= e.time) strike(i, state, e);
    last = Math.max(last, e.time);
  }
  if (Z.mt[i] >= last) {
    state.move = -1;
    Z.think[i] = Z.mt[i] = 0;
    Z.mode[i] = ANIM.idle;
  }
  return true;
}
