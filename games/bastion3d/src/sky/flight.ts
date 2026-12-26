// Everything the forge's machines throw: shells, piercing rounds, rockets that curve in, rain that comes down on a
// whole field, and the great missile that climbs, turns over and dives.
import { SIEGE } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { blast, rake } from './blows.ts';
import { type By, note, type Shot, WAR } from './war.ts';

type P3 = [number, number, number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const glide = (t: number) => t * t * (3 - 2 * t);

/** Looses one. It flies `life` seconds to `to`, following foe `mark` while that one lives. */
export function sendOff(
  by: By,
  kind: Shot['kind'],
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  life: number,
  dmg: number,
  splash: number,
  mark = 0,
): void {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1;
  const [vx, vy, vz] = to.map((v, k) => (v - from[k]) / d);
  const [x, y, z] = from;
  const seed = (WAR.serial++ * 13) % 991;
  WAR.shots.push({
    by,
    kind,
    from,
    to: [...to],
    x,
    y,
    z,
    vx,
    vy,
    vz,
    t: 0,
    life,
    mark,
    dmg,
    splash,
    seed,
    struck: new Set(),
  });
}
/** Heights and swerves of each flight, `u` 0..1 of its way. */
const PATH: Record<Shot['kind'], (s: Shot, u: number) => P3> = {
  shell: (s, u) => straight(s, u, 0.5),
  sting: (s, u) => straight(s, u, 0.9),
  sabot: (s, u) => straight(s, u, 0),
  // out of the tube along the pod, a swing to its own side, then in on the mark
  rocket(s, u) {
    const p = straight(s, u * u * 0.45 + u * 0.55, 0);
    const side = (dice(s.seed, 1) - 0.5) * 7 * Math.sin(Math.PI * u) * (1 - u * 0.4);
    const d = Math.hypot(s.to[0] - s.from[0], s.to[2] - s.from[2]) || 1;
    const [ux, uz] = [(s.to[0] - s.from[0]) / d, (s.to[2] - s.from[2]) / d];
    return [p[0] - uz * side, p[1] + Math.sin(Math.PI * u) * (3 + 2.4 * dice(s.seed, 2)), p[2] + ux * side];
  },
  rain(s, u) {
    const p = straight(s, u, 0);
    const wob = Math.sin(u * 17 + s.seed) * 0.32 * (1 - u);
    return [p[0] + wob, p[1] + 4 * u * (1 - u) * (8.5 + 3 * dice(s.seed, 2)), p[2] - wob];
  },
  siege(s) {
    const { lift, over, high } = SIEGE;
    const [x, y, z] = s.from;
    if (s.t < lift) return [x, y + high * (s.t / lift) ** 2.3, z];
    const a = (s.t - lift) / over;
    const reach = 0.42;
    const top = y + high;
    const [mx, mz] = [mix(x, s.to[0], reach), mix(z, s.to[2], reach)];
    if (a < 1) {
      // over the top on a quarter turn
      const turn = a * Math.PI * 0.62;
      const k = Math.sin(turn) / Math.sin(Math.PI * 0.62);
      return [mix(x, mx, a * 0.45 + k * 0.55 * a), top + 5.5 * Math.sin(turn), mix(z, mz, a * 0.45 + k * 0.55 * a)];
    }
    const b = Math.min(1, (s.t - lift - over) / SIEGE.dive);
    const crest = top + 5.5 * Math.sin(Math.PI * 0.62);
    const fall = b ** 1.7;
    return [mix(mx, s.to[0], fall), mix(crest, s.to[1], fall), mix(mz, s.to[2], fall)];
  },
};
function straight(s: Shot, u: number, arc: number): P3 {
  return [mix(s.from[0], s.to[0], u), mix(s.from[1], s.to[1], u) + 4 * u * (1 - u) * arc, mix(s.from[2], s.to[2], u)];
}
function follow(s: Shot): void {
  const q = foe(s.mark);
  if (!q) return;
  // the last stretch is flown blind: it strikes where it was going
  const k = s.kind === 'siege' ? 0.12 : 0.35 * (1 - glide(s.t / s.life));
  s.to[0] = mix(s.to[0], q.x, k);
  s.to[2] = mix(s.to[2], q.z, k);
  s.to[1] = groundY(s.to[0], s.to[2]) + (s.kind === 'siege' ? 0.2 : q.y);
}
function pierce(s: Shot, x: number, z: number, step: number): void {
  const yaw = Math.atan2(s.vx, s.vz);
  for (const key of rake(s.by, x, z, yaw, -0.4, step + 0.4, s.splash, s.dmg, { push: 2.2, struck: s.struck })) {
    const q = foe(key);
    if (q) note('spark', q.x, q.y + groundY(q.x, q.z), q.z, yaw, 1.3);
  }
}
export function flyAll(dt: number): void {
  const shots = WAR.shots;
  if (!shots.length) return;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    s.t += dt;
    follow(s);
    const u = Math.min(1, s.t / s.life);
    const [x, y, z] = PATH[s.kind](s, u);
    const [dx, dy, dz] = [x - s.x, y - s.y, z - s.z];
    const d = Math.hypot(dx, dy, dz);
    if (d > 1e-4) [s.vx, s.vy, s.vz] = [dx / d, dy / d, dz / d];
    if (s.kind === 'sabot') pierce(s, s.x, s.z, Math.hypot(dx, dz));
    [s.x, s.y, s.z] = [x, y, z];
    if (u >= 1) arrive(s);
  }
  // A hit may have voided its caster and replaced the list. Keep the survivors in their original order.
  const live = WAR.shots;
  let kept = 0;
  for (let i = 0; i < live.length; i++) if (live[i].t < live[i].life) live[kept++] = live[i];
  live.length = kept;
}
const PUSH: Partial<Record<Shot['kind'], number>> = { siege: 5.5, rocket: 1.2, shell: 0.6, sting: 1.4 };
function arrive(s: Shot): void {
  const [x, , z] = s.to;
  if (s.kind === 'sabot') {
    note('pock', x, groundY(x, z), z, Math.atan2(s.vx, s.vz), 2.2);
    return;
  }
  blast(s.by, x, z, s.splash, s.dmg, { push: PUSH[s.kind] ?? 0, stun: s.kind === 'siege' ? 1.4 : 0 });
  note(s.kind === 'sting' ? 'nova' : 'boom', x, groundY(x, z), z, Math.atan2(s.vx, s.vz), s.splash);
}
