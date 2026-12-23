// The firing cycle of each of the ten towers: what leaves the barrel when, and what it does where it lands.
import { CHAIN, DOOM, SALVO, SIEGE, STORM_GUN, TOWER } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { blast, hit, inDisc, nearest, rake } from './blows.ts';
import { sendOff } from './flight.ts';
import type { Tower } from './tower.ts';
import { later, note, WAR } from './war.ts';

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
  const { splash, speed } = TOWER.T01;
  const from = w.mouth();
  flash(w, from, 1);
  sendOff(w.by, 'shell', from, goal(w), span(from, goal(w)) / speed, w.dmg, splash, w.mark);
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
      const id = foe(w.mark) ? w.mark : nearest(w.by, w.aim.x, w.aim.z, 5);
      const q = foe(id);
      const wide = STORM_GUN.spread;
      const { x, z } = q ?? w.aim;
      const [px, pz] = [x + (dice(n, 61) - 0.5) * wide, z + (dice(n, 62) - 0.5) * wide];
      const good = !!q && dice(n + w.shots * 41, 63) < 0.82;
      const y = groundY(px, pz) + (good ? q.y : 0.05);
      note('tracer', px, y, pz, w.yaw, good ? 1 : 0, [...from, px, y, pz]);
      if (good) hit(w.by, id, w.dmg);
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
  const { speed, splash } = TOWER.T03;
  const { dmg, range } = w;
  const from = w.mouth();
  const y = groundY(w.aim.x, w.aim.z) + 0.7;
  const [x, z] = [w.x + Math.sin(w.yaw) * range, w.z + Math.cos(w.yaw) * range];
  flash(w, from, 2.6);
  note('rail', from[0], from[1], from[2], w.yaw, 1, [...from, x, y, z]);
  sendOff(w.by, 'sabot', from, [x, y, z], span(from, [x, y, z]) / speed, dmg, splash);
}
/** Where the side limbs leave the main channel. */
const joint = (a: readonly number[], b: readonly number[]): number[] => a.map((v, k) => v + (b[k] - v) * 0.72);
function fork(w: Tower): void {
  const { splash } = TOWER.T04;
  const { dmg, range } = w;
  const from = w.mouth();
  const q = foe(w.mark) ?? foe(nearest(w.by, w.x, w.z, range));
  if (!q) return;
  const { x, z } = q;
  const y = groundY(x, z) + 0.1;
  note('fork', x, y, z, w.yaw, 1, [...from, x, y, z]);
  const limbs = inDisc(w.by, x, z, splash).filter((o) => o.key !== q.key);
  for (const o of limbs.slice(0, 5)) {
    const path = [...joint(from, [x, y, z]), o.x, y + 0.4, o.z];
    note('fork', o.x, groundY(o.x, o.z) + o.y, o.z, w.yaw, 0.45, path);
  }
  blast(w.by, x, z, splash, dmg, { stun: 0.7, rim: 0.4 });
}
/** The bolt is with each body in turn; the whole path is found as it starts. */
function chain(w: Tower, k: number): void {
  const { splash } = TOWER.T05;
  const { dmg, range } = w;
  const struck = new Set<number>();
  const path: number[] = [...w.mouth(k)];
  let q = foe(nearest(w.by, w.x, w.z, range));
  for (let n = 0; n < CHAIN.leaps && q; n++) {
    struck.add(q.key);
    path.push(q.x, groundY(q.x, q.z) + q.y, q.z);
    later(n * CHAIN.hop, w.by, { do: 'wound', key: q.key, dmg: dmg * CHAIN.keep ** n });
    q = foe(nearest(w.by, q.x, q.z, splash, 0, struck));
  }
  if (path.length > 3) note('chain', path[0], path[1], path[2], w.yaw, 1, path);
}
function lance(w: Tower): void {
  const { splash } = TOWER.T06;
  const { dmg, range } = w;
  const from = w.mouth();
  const [x, z] = [w.x + Math.sin(w.yaw) * range, w.z + Math.cos(w.yaw) * range];
  const d = Math.hypot(w.aim.x - from[0], w.aim.z - from[2]) || 1;
  // on through the mark and down to the ground behind it
  const y = Math.max(groundY(x, z) + 0.25, from[1] + ((w.aim.y - from[1]) / d) * (range - 4.6));
  note('lance', from[0], from[1], from[2], w.yaw, 1, [...from, x, y, z]);
  rake(w.by, w.x, w.z, w.yaw, 3, range, splash, dmg, { push: 1.6, stun: 0.5 });
}
const rings: Acts['turn'] = (w, dt, run) => {
  const [at] = TOWER.T06.fire;
  const up = w.t >= 0 && w.t < at ? (w.t / at) ** 2 * 5 : 0;
  w.rate += (run * (0.12 + up) - w.rate) * Math.min(1, dt * (up ? 9 : 1.4));
  w.spin += w.rate * dt;
};
function rocket(w: Tower, k: number): void {
  const { splash, speed } = TOWER.T07;
  const { dmg, range } = w;
  const from = w.mouth(k);
  flash(w, from, 0.7);
  // each takes the next zombie, so four rockets are not spent on one
  const taken = new Set(WAR.shots.map((s) => s.mark));
  const id = nearest(w.by, w.aim.x, w.aim.z, 6, 0, taken) || w.mark || nearest(w.by, w.x, w.z, range);
  const q = foe(id);
  const to: [number, number, number] = q ? [q.x, groundY(q.x, q.z) + q.y, q.z] : goal(w);
  sendOff(w.by, 'rocket', from, to, span(from, to) / speed + 0.25, dmg, splash, id);
}
const storm: Acts = {
  fire(w, was, t) {
    const { fire, splash, speed } = TOWER.T08;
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
        sendOff(w.by, 'rain', from, [x, groundY(x, z), z], span(from, [x, 0, z]) / speed + 0.55, w.dmg, splash);
      }
  },
  turn: still,
};
function siege(w: Tower): void {
  const { splash } = TOWER.T09;
  const { lift, over, dive } = SIEGE;
  const from = w.spot([-1.74, 4.17, 0], 0);
  note('lift', from[0], w.y + 2.6, from[2], w.yaw, 1);
  sendOff(
    w.by,
    'siege',
    from,
    [w.aim.x, groundY(w.aim.x, w.aim.z), w.aim.z],
    lift + over + dive,
    w.dmg,
    splash,
    w.mark,
  );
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
    const { splash } = TOWER.T10;
    for (let k = beats(was); k < beats(t); k++) {
      // the front runs out along the ground, then the whole line burns
      const far = Math.min(reach, 6 + ((k + 1) * tick * reach) / 0.32);
      rake(w.by, w.x, w.z, w.yaw, 3, far, splash, (w.dmg * tick) / lasts, { push: 0.5, stun: 0.4 });
    }
    // what it ploughed up goes off behind it
    const end = at + lasts + 0.15;
    if (was >= end || t < end) return;
    for (let a = 8; a < reach; a += 5) {
      const [x, z] = [w.x + Math.sin(w.yaw) * a, w.z + Math.cos(w.yaw) * a];
      later((a - 8) * 0.014, w.by, { do: 'ember', x, z, dmg: DOOM.ember * w.might });
    }
  },
  turn: still,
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
