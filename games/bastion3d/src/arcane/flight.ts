// What is thrown: every missile flies a bent way to its mark, may be stopped by a wall of the other side, and strikes
// what it meets.
import type { P3 } from '../sky/act-kit.ts';
import { blast, hit, inDisc } from '../sky/blows.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { LANDS } from './acts.ts';
import type { Mage } from './mage.ts';
import { type ArcaneShot, REALM, type ShotKind, sign } from './realm.ts';
import { stops } from './wards.ts';

interface Throw {
  speed: number;
  dmg: number;
  splash?: number;
  mark?: number;
  lock?: number;
  arc?: number;
  bend?: number;
  through?: boolean;
}
type Hand = Pick<Mage, 'by' | 'cast'>;
export function shoot(kind: ShotKind, m: Hand, from: P3, to: P3, how: Throw): void {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  REALM.shots.push({
    kind,
    by: m.by,
    cast: m.cast,
    from,
    to,
    x: from[0],
    y: from[1],
    z: from[2],
    t: 0,
    life: Math.max(0.12, d / how.speed),
    mark: how.mark ?? 0,
    lock: how.lock ?? 0,
    arc: how.arc ?? 0,
    bend: how.bend ?? 0,
    dmg: how.dmg,
    splash: how.splash ?? 0,
    seed: (REALM.serial++ * 7) % 997,
    through: how.through ?? false,
    struck: new Set(),
  });
}
/** Where `s` is at `u` 0..1 of its way. */
export function wayOf(s: Pick<ArcaneShot, 'from' | 'to' | 'arc' | 'bend'>, u: number): P3 {
  const { from: a, to: b } = s;
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const d = Math.hypot(dx, dz) || 1;
  const out = 4 * u * (1 - u);
  return [
    a[0] + dx * u - (dz / d) * s.bend * out,
    a[1] + (b[1] - a[1]) * u + s.arc * out,
    a[2] + dz * u + (dx / d) * s.bend * out,
  ];
}
/** The middle of foe `key`, or a point ahead at `aim`. */
export function towards(key: number, aim: { x: number; z: number }): P3 {
  const q = foe(key);
  return q ? [q.x, groundY(q.x, q.z) + q.y, q.z] : [aim.x, groundY(aim.x, aim.z) + 0.6, aim.z];
}
function meet(s: ArcaneShot): void {
  for (const q of inDisc(s.by, s.x, s.z, 0.9, s.struck)) {
    s.struck.add(q.key);
    hit(s.by, q.key, s.dmg);
    sign(`hit-${s.kind}`, q.x, s.y, q.z, 0, 1);
    LANDS[s.kind]?.(s, q.key);
  }
}
function arrive(s: ArcaneShot): void {
  sign(`hit-${s.kind}`, s.x, s.y, s.z, Math.atan2(s.to[0] - s.from[0], s.to[2] - s.from[2]), s.splash || 1);
  if (s.through) return;
  const q = foe(s.mark);
  const near = q && Math.hypot(q.x - s.x, q.z - s.z) < q.r + 1.2 ? q : undefined;
  if (s.splash) blast(s.by, s.x, s.z, s.splash, s.dmg, { rim: 0.55 });
  else if (near) hit(s.by, near.key, s.dmg);
  LANDS[s.kind]?.(s, near?.key ?? 0);
}
/** True while it goes on. */
function fly(s: ArcaneShot, dt: number): boolean {
  s.t += dt;
  const u = Math.min(1, s.t / s.life);
  if (s.mark && s.life - s.t > s.lock) {
    const q = foe(s.mark);
    if (q) s.to = [q.x, groundY(q.x, q.z) + q.y, q.z];
  }
  const was: P3 = [s.x, s.y, s.z];
  [s.x, s.y, s.z] = wayOf(s, u);
  if (stops(s, was)) return false;
  if (s.through) meet(s);
  if (u < 1) return true;
  arrive(s);
  return false;
}
// Separate the shots born during a hit from those already in flight, including a cast that cancels other shots.
let pending: ArcaneShot[] = [];
export function flyShots(dt: number): void {
  const now = REALM.shots;
  if (!now.length) return;
  REALM.shots = pending;
  let left = 0;
  for (let i = 0; i < now.length; i++) if (fly(now[i], dt)) now[left++] = now[i];
  now.length = left;
  pending = REALM.shots;
  for (let i = 0; i < pending.length; i++) now.push(pending[i]);
  pending.length = 0;
  REALM.shots = now;
}
