// How each tower's own parts move: the turret turns, barrels lift, recoil and run back, tubes empty and reload, wings
// unfold. Bases never move.
import { SALVO, TOWER, type TowerId } from '../data/sky-war.ts';
import type { Machine } from './machine.ts';
import type { Tower } from './tower.ts';

const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const eased = (v: number): number => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
/** 0..1 back and home again after a shot `a` seconds ago: struck back at once, run out slowly. */
const kick = (a: number, home: number): number =>
  a < 0 ? 0 : a < 0.05 ? a / 0.05 : (1 - eased((a - 0.05) / home)) ** 1.4;
/** Second of the running cycle, or far past it at rest. */
const second = (w: Tower): number => (w.shown < 0 ? 99 : w.shown);
/** 0..1 up to the shot, then let go. */
const gather = (w: Tower, from: number, at: number): number => {
  const t = second(w);
  return t < at ? eased((t - from) / (at - from)) : t > 90 ? 0 : Math.max(0, 1 - (t - at) * 2.2);
};
const HALF = Math.PI / 2;

const POSE: Record<TowerId, (m: Machine, w: Tower, turn: number) => void> = {
  T01(m, w, turn) {
    const r = kick(second(w) - TOWER.T01.fire[0], 0.62) * 0.62;
    m.pose('turret', [0, turn, 0]);
    m.pose('barrel', [0, 0, w.pitch], [-r * Math.cos(w.pitch), -r * Math.sin(w.pitch), 0]);
    for (const [k, name] of ['gearR', 'gearL'].entries()) m.pose(name, [0, 0, (w.pitch * 2 + r * 1.5) * (k ? 1 : -1)]);
  },
  T02(m, w, turn) {
    const firing = second(w) > TOWER.T02.fire[0] && second(w) < TOWER.T02.fire[1];
    const shake = firing ? Math.sin(w.shown * 138) * 0.05 : 0;
    m.pose('turret', [0, turn, 0]);
    m.pose('gun', [0, 0, w.pitch + shake * 0.05], [-Math.abs(shake), 0, 0]);
    m.pose('barrel', [w.spin * Math.PI * 2, 0, 0]);
    m.charge = clamp(w.rate / 11);
  },
  T03(m, w, turn) {
    const [at] = TOWER.T03.fire;
    const r = kick(second(w) - at, 1.5);
    m.pose('turret', [0, turn, 0], [-r * 0.16, 0, 0]);
    m.pose('gun', [0, 0, w.pitch + r * 0.045]);
    m.pose('barrel', [0, 0, 0], [-r * 1.75 + gather(w, 0.2, at) * 0.18, 0, 0]);
    m.charge = gather(w, 0.1, at);
  },
  T04(m, w) {
    const c = gather(w, 0, TOWER.T04.fire[0]);
    m.pose('orb', [0, w.spin, 0], [0, c * 0.42 + Math.sin(w.spin * 1.4) * 0.05, 0]);
    m.charge = c;
  },
  T05(m, w) {
    const t = second(w);
    const [a, b, c] = TOWER.T05.fire;
    // the arm that speaks leans out for its stroke
    const lean = (at: number) => Math.max(0, 1 - Math.abs(t - at) * 3.4) * 0.1;
    m.pose('armR', [lean(a), 0, 0]);
    m.pose('armL', [-lean(c), 0, 0]);
    m.charge = Math.max(lean(a), lean(b), lean(c)) * 10;
  },
  T06(m, w, turn) {
    const [at] = TOWER.T06.fire;
    const r = kick(second(w) - at, 1.1);
    m.pose('turret', [0, turn, 0], [-r * 0.1, 0, 0]);
    m.pose('gun', [0, 0, w.pitch + r * 0.05], [-r * 0.5, 0, 0]);
    const a = w.spin * Math.PI * 2;
    m.pose('gear', [a * 0.5, 0, 0]);
    // the rear ring runs first and slowest; each one ahead is faster
    m.pose('ring2', [a, 0, 0]);
    m.pose('ring1', [-a * 1.6, 0, 0]);
    m.pose('ring0', [a * 2.4, 0, 0]);
    m.charge = gather(w, 0, at);
  },
  T07(m, w, turn) {
    m.pose('turret', [0, turn, 0]);
    const t = second(w);
    for (const [k, at] of TOWER.T07.fire.entries()) {
      const out = t > 90 || t < at ? 0 : 1 - eased((t - 2.5 - k * 0.3) / 0.6);
      m.pose(`rocket${k}`, [0, 0, 0], [-0.85 * out, 0, 0]);
    }
  },
  T08(m, w, turn) {
    const t = second(w);
    m.pose('turret', [0, turn, 0]);
    // the pods lift their noses to loose the rain
    const up = t > 90 ? 0 : eased(t / 0.35) * (1 - eased((t - 3.4) / 0.8));
    let shake = 0;
    for (const [k, at] of TOWER.T08.fire.entries()) {
      const end = at + SALVO.rockets * SALVO.gap;
      const out = t > 90 || t < at ? 0 : eased((t - at) / (end - at)) * (1 - eased((t - end - 1.7) / 0.7));
      m.pose(k ? 'tipsL' : 'tipsR', [0, 0, 0], [-0.62 * out, 0, 0]);
      if (t > at && t < end) shake = Math.sin(t * 66) * 0.018;
    }
    m.pose('pods', [shake * (t < 2 ? 1 : -1), 0, up * 0.42 + shake], [-Math.abs(shake) * 5, 0, 0]);
  },
  T09(m, w, turn) {
    const t = second(w);
    const [at] = TOWER.T09.fire;
    m.pose('turret', [0, turn, 0]);
    const up = t > 90 ? 0 : eased((t - 0.1) / 1.35) * (1 - eased((t - at - 1.6) / 1.6));
    m.pose('rack', [0, 0, up * SIEGE_TILT]);
    // it leaves with the shot; the next is run up the rail from behind
    const gone = t < 90 && t >= at;
    const load = gone ? eased((t - 7) / 1.7) : 1;
    m.part('missile').visible = !gone || t > 7;
    m.pose('missile', [0, 0, 0], [-(1 - load) * 2.6, (1 - load) * 1.05, 0]);
    m.charge = gather(w, 0.2, at);
  },
  T10(m, w, turn) {
    const t = second(w);
    const [at] = TOWER.T10.fire;
    const open = t > 90 ? 0 : eased(t / 1.1) * (1 - eased((t - at - 2.6) / 1.8));
    const c = gather(w, 0.6, at);
    const hold = t > at && t < at + 1.3 ? 1 : 0;
    const r = Math.max(kick(t - at, 2.4), hold * 0.75);
    const tremble = (c * c + hold) * Math.sin(t * 71) * 0.012;
    m.pose('turret', [0, turn, 0], [-r * 0.28, tremble, 0]);
    m.pose('barrel', [0, 0, w.pitch + tremble], [-r * 0.85, 0, 0]);
    // folded back along the gun at rest; they spread for the charge and are thrown back by the shot
    const back = 0.95 * (1 - open) + r * 0.3;
    for (const [k, side] of [
      ['wingR', 1],
      ['wingL', -1],
    ] as const)
      m.pose(k, [-side * (0.18 * (1 - open) - c * 0.16 + tremble * 2), -side * back, 0]);
    for (const [k, side] of [
      ['finR', 1],
      ['finL', -1],
    ] as const)
      m.pose(k, [side * (0.25 * (1 - open) + c * 0.12), -side * back * 1.05, 0]);
    m.charge = Math.max(c, hold) * 1.4;
  },
};
/** How far the great missile's rack turns up from rest (rad). */
const SIEGE_TILT = HALF + 0.28;

/** Poses `m` as `w` stands; its root faces `home`. */
export function poseTower(m: Machine, w: Tower, home: number): void {
  POSE[w.id](m, w, w.yaw - home);
}
