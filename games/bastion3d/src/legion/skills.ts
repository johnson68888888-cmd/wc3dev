// What the horde's elites and troops do beyond a plain blow: choosing a skill, crossing the ground, marks, last cries.

import { beyond, STAND } from '../data/girth.ts';
import { HOST_AILMENT } from '../data/host-blows.ts';
import { ELITE_PASSIVE } from '../data/host-skills.ts';
import { type HostState, type HostType, hostDamage, hostType, type Strike, type Technique } from '../data/legion.ts';
import { ZTYPE } from '../data/zombies.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import {
  bindSoldier,
  bleedSoldier,
  brokenArmor,
  dazeSoldier,
  hushSoldier,
  shoveSoldier,
  sunderSoldier,
} from '../units/ailments.ts';
import { blowOn } from '../units/combat-stats.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { HALF, hordeBlocked } from '../world/grid.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { CRIES } from './cries.ts';

const { sunder: SUNDER, pool: POOL } = HOST_AILMENT;
const WISP = { first: 0.55, every: 0.3, r: 1.4, out: 1.1 };

const reaches = (m: Technique, unit: HostType, d: number): boolean =>
  d <= (m.range ?? unit.range) && d >= (m.near ?? 0);

/** How far row i can strike from now: a skill that is ready may reach past its basic blow. */
export function hostReach(i: number): number {
  const unit = hostType(Z.host[i]);
  if (!unit) return 0;
  const ready = G.cohorts[Z.id[i]]?.ready;
  let far = unit.range;
  if (ready)
    for (let j = 1; j < unit.moves.length; j++) if (G.time >= ready[j]) far = Math.max(far, unit.moves[j].range ?? 0);
  return far;
}
/** The skill row i uses on a target `d` metres off, or -1: the last ready one whose distance fits, else its blow. */
export function readyMove(unit: HostType, state: HostState, d: number, s: Soldier | null): number {
  const off = Math.max(0, d - (s ? beyond(s.def) : 0) - 0.05);
  const best = state.ready.findLastIndex((at, j) => {
    const m = unit.moves[j];
    return !!m && G.time >= at && (!m.troops || !!s) && reaches(m, unit, off);
  });
  return best < 0 && off <= unit.range ? 0 : best;
}
/** Whom a leaping skill goes for: the farthest soldier it reaches in plain sight. */
export function farthest(i: number, m: Technique, s: Soldier): Soldier {
  let best = s;
  let far = 0;
  for (const o of SOL) {
    if (!o.alive || !canHit(Z.f[i], o.f) || (o.def.hero && G.hero.st.windwalk > 0)) continue;
    const d = Math.hypot(o.x - Z.x[i], o.z - Z.z[i]);
    if (d <= far || d > (m.range ?? 0) || !losFree(Z.x[i], Z.z[i], o.x, o.z, Z.f[i])) continue;
    far = d;
    best = o;
  }
  return best;
}
/** Sets out on a leap of `d` metres along (dx, dz), down to where its plain blow would be struck from (`near`), and
 *  returns how far off the target is once it has landed. */
export function takeLeap(state: HostState, m: Technique, dx: number, dz: number, d: number, near: number): number {
  delete state.leap;
  if (!m.rush) return d;
  const go = Math.max(0, d - near);
  if (go) state.leap = [(dx / d) * go, (dz / d) * go];
  return d - go;
}
/** Carries row i along its leap for the part of the step inside the skill's rush; blocked ground stops it. */
export function leapStep(i: number, state: HostState, m: Technique, prev: number): void {
  if (!m.rush || !state.leap) return;
  const [from, to] = m.rush;
  const share = (Math.min(to, Z.mt[i]) - Math.max(from, prev)) / (to - from);
  if (share <= 0) return;
  const x = Z.x[i] + state.leap[0] * share;
  const z = Z.z[i] + state.leap[1] * share;
  if (hordeBlocked(Math.floor(x + HALF), Math.floor(z + HALF))) return;
  Z.x[i] = x;
  Z.z[i] = z;
}

/** Whether (dx, dz) from the actor lies in the fan of blow e. */
export const inFan = (i: number, e: Strike, dx: number, dz: number): boolean =>
  !e.arc || dx * Math.sin(Z.yaw[i]) + dz * Math.cos(Z.yaw[i]) >= e.arc * Math.hypot(dx, dz);
export const lowShare = (e: Strike, s: Soldier): number => (e.low && s.hp < s.def.hp * ELITE_PASSIVE.low ? e.low : 1);

/** What blow e leaves on a soldier besides the wound. */
export function markSoldier(e: Strike, s: Soldier): void {
  if (e.bleed) bleedSoldier(s, e.bleed * hostDamage(G.diff), ELITE_PASSIVE.bleedTime);
  if (e.bind) bindSoldier(s, e.bind);
  if (e.hush) hushSoldier(s, e.hush);
  if (e.sunder) sunderSoldier(s, Math.min(SUNDER.most, brokenArmor(s) + e.sunder), SUNDER.time);
}
/** What blow e leaves on the ground at (x, z), or calls up. */
export function leaveBehind(i: number, state: HostState, e: Strike, x: number, z: number): void {
  const from = G.time;
  if (e.pool)
    for (let k = 1; k <= POOL.ticks; k++)
      state.after.push({
        x,
        z,
        r: POOL.r,
        amount: e.pool,
        time: from + k * POOL.every,
        kind: e.fire ? 'fire' : 'pool',
        from,
      });
  if (e.wisps)
    for (let k = 0; k < 3; k++) {
      const a = Z.yaw[i] + k * 2.1;
      const time = from + WISP.first + k * WISP.every;
      const at = { x: x + Math.sin(a) * WISP.out, z: z + Math.cos(a) * WISP.out };
      state.after.push({ ...at, r: WISP.r, amount: e.wisps, time, kind: 'wisp', from });
    }
  if (e.kind === 'howl') howl(i, e.r);
}
/** The hunter's own kind: hunters, stitched hounds and the horde's runners. */
const pack = (j: number): boolean => Z.type[j] === ZTYPE.runner || PACK.has(hostType(Z.host[j])?.id ?? '');
const PACK = new Set(['E04', 'S04']);
function howl(i: number, r: number): void {
  for (let j = 0; j < Z.n; j++) {
    if (Z.f[j] !== Z.f[i] || Z.state[j] !== ZSTATE.active || !pack(j)) continue;
    if ((Z.x[j] - Z.x[i]) ** 2 + (Z.z[j] - Z.z[i]) ** 2 <= r * r) Z.rage[j] = G.time + ELITE_PASSIVE.howl.time;
  }
}

/** The last cries of sirens killed since the previous step. */
export function criesStep(): void {
  const { r, amount, push } = ELITE_PASSIVE.cry;
  for (const c of CRIES.splice(0))
    for (const s of SOL) {
      const dx = s.x - c.x;
      const dz = s.z - c.z;
      const d = Math.hypot(dx, dz) || 1;
      if (!s.alive || d > r || !canHit(c.f, s.f)) continue;
      shoveSoldier(s, dx / d, dz / d, push);
      dazeSoldier(s, 0.3);
      blowOn(s, amount * hostDamage(G.diff), 'magic', c.f);
    }
}
/** How far from the middle of `s` a leap of `unit` comes down. */
export const leapEnd = (unit: HostType, s: Soldier | null): number =>
  unit.range - STAND.slack + (s ? beyond(s.def) : 0);
