// The firing cycle of each of the ten towers: what leaves the barrel when, and what it does where it lands.
import { CHAIN, DOOM, SALVO, SIEGE, STORM_GUN, TOWER } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { sendOff } from './flight.ts';
import type { Tower } from './tower.ts';
import { blast, chest, inDisc, nearest, note, rake, rowOf, WAR, wound } from './war.ts';

interface Acts {
  /** The cycle ran from `was` to `t`. */
  fire(w: Tower, was: number, t: number): void;
  /** Barrels and rings that turn, at `run` of their strength. */
  turn(w: Tower, dt: number, run: number): void;
}
const still = (): void => {};
/** Calls `go(k)` for each moment the clock just passed. */
function passing(times: readonly number[], was: number, t: number, go: (k: number) => void): void {
  for (const [k, at] of times.entries()) if (was < at && t >= at) go(k);
}
const single = (go: (w: Tower, k: number) => void, turn: Acts['turn'] = still): Acts => ({
  fire: (w, was, t) => passing(TOWER[w.id].fire, was, t, (k) => go(w, k)),
  turn,
});
function flash(w: Tower, at: readonly [number, number, number], size: number): void {
  note('muzzle', at[0], at[1], at[2], w.yaw, size, [w.pitch]);
}
const goal = (w: Tower): [number, number, number] => [w.aim.x, w.aim.y, w.aim.z];
const span = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function cannon(w: Tower): void {
  const { dmg, splash, speed } = TOWER.T01;
  const from = w.mouth();
  flash(w, from, 1);
  sendOff('shell', from, goal(w), span(from, goal(w)) / speed, dmg, splash, w.mark);
}
/** Rounds the storm gun has fired by second `t` of its cycle. */
const rounds = (t: number): number => {
  const [from, to] = TOWER.T02.fire;
  return Math.floor(Math.max(0, Math.min(t, to) - from) * STORM_GUN.rate);
};
const stormGun: Acts = {
  fire(w, was, t) {
    for (let n = rounds(was); n < rounds(t); n++) {
      const from = w.mouth();
      const i = rowOf(w.mark);
      const id = i >= 0 ? w.mark : nearest(w.aim.x, w.aim.z, 5);
      const k = rowOf(id);
      const wide = STORM_GUN.spread;
      const [x, z] = k >= 0 ? [Z.x[k], Z.z[k]] : [w.aim.x, w.aim.z];
      const [px, pz] = [x + (dice(n, 61) - 0.5) * wide, z + (dice(n, 62) - 0.5) * wide];
      const hit = k >= 0 && dice(n + w.shots * 41, 63) < 0.82;
      const y = groundY(px, pz) + (hit ? chest(k) : 0.05);
      note('tracer', px, y, pz, w.yaw, hit ? 1 : 0, [...from, px, y, pz]);
      if (hit) wound(id, TOWER.T02.dmg);
      w.shots++;
    }
  },
  turn(w, dt, run) {
    const [from, to] = TOWER.T02.fire;
    const want = run && w.t >= 0 && w.t < to ? 11 : 0;
    // up in the second before it fires, down slowly after the last round
    w.rate += (want - w.rate) * Math.min(1, dt * (want ? 3.4 / from : 1.3));
    w.spin += w.rate * dt;
  },
};
function rail(w: Tower): void {
  const { dmg, range, speed, splash } = TOWER.T03;
  const from = w.mouth();
  const y = groundY(w.aim.x, w.aim.z) + 0.7;
  const [x, z] = [w.x + Math.sin(w.yaw) * range, w.z + Math.cos(w.yaw) * range];
  flash(w, from, 2.6);
  note('rail', from[0], from[1], from[2], w.yaw, 1, [...from, x, y, z]);
  sendOff('sabot', from, [x, y, z], span(from, [x, y, z]) / speed, dmg, splash);
}
/** Where the side limbs leave the main channel. */
const joint = (a: readonly number[], b: readonly number[]): number[] => a.map((v, k) => v + (b[k] - v) * 0.72);
function fork(w: Tower): void {
  const { dmg, splash, range } = TOWER.T04;
  const from = w.mouth();
  const id = rowOf(w.mark) >= 0 ? w.mark : nearest(w.x, w.z, range);
  const i = rowOf(id);
  if (i < 0) return;
  const [x, z] = [Z.x[i], Z.z[i]];
  const y = groundY(x, z) + 0.1;
  const limbs = inDisc(x, z, splash).filter((k) => k !== id);
  note('fork', x, y, z, w.yaw, 1, [...from, x, y, z]);
  for (const k of limbs.slice(0, 5)) {
    const j = rowOf(k);
    note('fork', Z.x[j], groundY(Z.x[j], Z.z[j]) + chest(j), Z.z[j], w.yaw, 0.45, [
      ...joint(from, [x, y, z]),
      Z.x[j],
      y + 0.4,
      Z.z[j],
    ]);
  }
  blast(x, z, splash, dmg, { stun: 0.7, rim: 0.4 });
}
/** The bolt is with each body in turn; the whole path is found as it starts. */
function chain(w: Tower, k: number): void {
  const { dmg, range, splash } = TOWER.T05;
  const struck = new Set<number>();
  const path: number[] = [...w.mouth(k)];
  let id = nearest(w.x, w.z, range);
  for (let n = 0; n < CHAIN.leaps && id; n++) {
    const i = rowOf(id);
    if (i < 0) break;
    struck.add(id);
    const [x, z] = [Z.x[i], Z.z[i]];
    path.push(x, groundY(x, z) + chest(i), z);
    LATE.push({ at: WAR.time + n * CHAIN.hop, id, dmg: dmg * CHAIN.keep ** n });
    id = nearest(x, z, splash, 0, struck);
  }
  if (path.length > 3) note('chain', path[0], path[1], path[2], w.yaw, 1, path);
}
/** Wounds that wait for the bolt to arrive. */
const LATE: { at: number; id: number; dmg: number }[] = [];
export function lateWounds(): void {
  for (let k = LATE.length - 1; k >= 0; k--) {
    if (LATE[k].at > WAR.time) continue;
    const [{ id, dmg }] = LATE.splice(k, 1);
    wound(id, dmg);
  }
}
export const dropLate = (): void => {
  LATE.length = 0;
};
function lance(w: Tower): void {
  const { dmg, range, splash } = TOWER.T06;
  const from = w.mouth();
  const [x, z] = [w.x + Math.sin(w.yaw) * range, w.z + Math.cos(w.yaw) * range];
  const d = Math.hypot(w.aim.x - from[0], w.aim.z - from[2]) || 1;
  // on through the mark and down to the ground behind it
  const y = Math.max(groundY(x, z) + 0.25, from[1] + ((w.aim.y - from[1]) / d) * (range - 4.6));
  note('lance', from[0], from[1], from[2], w.yaw, 1, [...from, x, y, z]);
  rake(w.x, w.z, w.yaw, 3, range, splash, dmg, { push: 1.6, stun: 0.5 });
}
const rings: Acts['turn'] = (w, dt, run) => {
  const [at] = TOWER.T06.fire;
  const up = w.t >= 0 && w.t < at ? (w.t / at) ** 2 * 5 : 0;
  w.rate += (run * (0.12 + up) - w.rate) * Math.min(1, dt * (up ? 9 : 1.4));
  w.spin += w.rate * dt;
};
function rocket(w: Tower, k: number): void {
  const { dmg, splash, speed, range } = TOWER.T07;
  const from = w.mouth(k);
  flash(w, from, 0.7);
  // each takes the next zombie, so four rockets are not spent on one
  const taken = new Set(WAR.shots.map((s) => s.mark));
  const id = nearest(w.aim.x, w.aim.z, 6, 0, taken) || w.mark || nearest(w.x, w.z, range);
  const i = rowOf(id);
  const to: [number, number, number] = i < 0 ? goal(w) : [Z.x[i], groundY(Z.x[i], Z.z[i]) + chest(i), Z.z[i]];
  sendOff('rocket', from, to, span(from, to) / speed + 0.25, dmg, splash, id);
}
const storm: Acts = {
  fire(w, was, t) {
    const { fire, dmg, splash, speed } = TOWER.T08;
    for (const [pod, start] of fire.entries())
      for (let n = 0; n < SALVO.rockets; n++) {
        const at = start + n * SALVO.gap;
        if (was >= at || t < at) continue;
        const [a, u, s] = [1, (n >> 2) * -0.46, ((n % 4) - 1.5) * 0.46];
        const m = pod ? -1.75 : 1.4;
        const from = w.spot([a, 3.95 + u, m + s]);
        const seed = w.shots++ + Math.floor(WAR.time * 7);
        const [turn, r] = [dice(seed, 71) * 6.283, Math.sqrt(dice(seed, 72)) * SALVO.wide];
        const [x, z] = [w.aim.x + Math.cos(turn) * r, w.aim.z + Math.sin(turn) * r];
        flash(w, from, 0.45);
        sendOff('rain', from, [x, groundY(x, z), z], span(from, [x, 0, z]) / speed + 0.55, dmg, splash);
      }
  },
  turn: still,
};
function siege(w: Tower): void {
  const { dmg, splash } = TOWER.T09;
  const { lift, over, dive } = SIEGE;
  const from = w.spot([-1.74, 4.17, 0], 0);
  note('lift', from[0], w.y + 2.6, from[2], w.yaw, 1);
  sendOff('siege', from, [w.aim.x, groundY(w.aim.x, w.aim.z), w.aim.z], lift + over + dive, dmg, splash, w.mark);
}
const doom: Acts = {
  fire(w, was, t) {
    const [at] = TOWER.T10.fire;
    const { lasts, tick, reach } = DOOM;
    if (was < at && t >= at) {
      const from = w.mouth();
      const [x, z] = [w.x + Math.sin(w.yaw) * reach, w.z + Math.cos(w.yaw) * reach];
      note('doom', from[0], from[1], from[2], w.yaw, 1, [...from, x, groundY(x, z) + 0.6, z]);
    }
    const beats = (s: number) => Math.floor(Math.max(0, Math.min(lasts, s - at)) / tick);
    const { dmg, splash } = TOWER.T10;
    for (let k = beats(was); k < beats(t); k++) {
      // the front runs out along the ground, then the whole line burns
      const far = Math.min(reach, 6 + ((k + 1) * tick * reach) / 0.32);
      rake(w.x, w.z, w.yaw, 3, far, splash, (dmg * tick) / lasts, { push: 0.5, stun: 0.4 });
    }
    // what it ploughed up goes off behind it
    const end = at + lasts + 0.15;
    if (was >= end || t < end) return;
    for (let a = 8; a < reach; a += 5) {
      const [x, z] = [w.x + Math.sin(w.yaw) * a, w.z + Math.cos(w.yaw) * a];
      LATE_BLASTS.push({ at: WAR.time + (a - 8) * 0.014, x, z });
    }
  },
  turn: still,
};
const LATE_BLASTS: { at: number; x: number; z: number }[] = [];
export function lateBlasts(): void {
  for (let k = LATE_BLASTS.length - 1; k >= 0; k--) {
    if (LATE_BLASTS[k].at > WAR.time) continue;
    const [{ x, z }] = LATE_BLASTS.splice(k, 1);
    blast(x, z, 3, 90, { push: 2 });
    note('nova', x, groundY(x, z), z, 0, 2.6);
  }
}
export const dropBlasts = (): void => {
  LATE_BLASTS.length = 0;
};

export const ACTIONS: Record<Tower['id'], Acts> = {
  T01: single(cannon),
  T02: stormGun,
  T03: single(rail),
  T04: single(fork),
  T05: single(chain),
  T06: single(lance, rings),
  T07: single(rocket),
  T08: storm,
  T09: single(siege),
  T10: doom,
};
