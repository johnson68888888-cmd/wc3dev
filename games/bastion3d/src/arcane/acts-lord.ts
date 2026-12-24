// What the master's moves do: the witch's tricks, the star goddess's verses, the empress's judgements.
import { BLACK_SUN, HATS, inLane, VERSE_BEATS } from '../data/arcane.ts';
import { blast, hit, inDisc, nearest, pull, rake } from '../sky/blows.ts';
import { daze, firm, foe, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, MAGE_ACTS } from './acts.ts';
import { shoot, towards } from './flight.ts';
import type { Mage } from './mage.ts';
import { chill, frosted, pair } from './marks.ts';
import { fallsDue, sign } from './realm.ts';

const TAU = Math.PI * 2;
/** Where the three hats come down round the aim, the true one first. */
function hatsOf(m: Pick<Mage, 'aim' | 'cast' | 'yaw'>): [number, number][] {
  return [0, 1, 2].map((k) => {
    const turn = m.yaw + Math.PI / 3 + ((k + (m.cast % 3)) * TAU) / 3;
    return [m.aim.x + Math.sin(turn) * HATS.out, m.aim.z + Math.cos(turn) * HATS.out];
  });
}
/** The way out: from the middle of the stage to the true hat. (dx, dz) from the middle, `yaw` towards that hat. */
export function laneSpares(dx: number, dz: number, yaw: number): boolean {
  const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  return along > 0 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < HATS.half;
}
/** The three pieces of the road of verses, from her to the aim and never straight: x, z of its four corners. */
function versesOf(m: Pick<Mage, 'x' | 'z' | 'aim'>): [number, number][] {
  const [dx, dz] = [m.aim.x - m.x, m.aim.z - m.z];
  const d = Math.hypot(dx, dz) || 1;
  const at = (u: number, side: number): [number, number] => [
    m.x + dx * u + (dz / d) * side,
    m.z + dz * u - (dx / d) * side,
  ];
  return [at(0.12, 0), at(0.4, 4.6), at(0.72, -4.6), at(1, 0)];
}
const flat = (p: readonly (readonly [number, number])[]): number[] => p.flatMap(([x, z]) => [x, groundY(x, z), z]);

Object.assign(MAGE_ACTS, {
  'F1.Attack': (m) =>
    shoot('star', m, m.tip(0), towards(m.mark, m.aim), {
      speed: 21,
      dmg: m.dmg,
      splash: 1.8,
      mark: m.mark,
      arc: 1.6,
      bend: m.cast % 2 ? 1.6 : -1.6,
    }),
  'F1.Swap'(m, k) {
    const { x, z } = m;
    if (k === 0) {
      // past her mark, to one side of it
      const turn = m.yaw + (m.cast % 2 ? 0.55 : -0.55);
      const far = Math.min(15, Math.hypot(m.aim.x - x, m.aim.z - z) + 4.5);
      const to = [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
      m.picks = to;
      sign('swap', ...m.tip(0), m.yaw, 1, [to[0], groundY(to[0], to[1]) + 2.2, to[1]]);
      return;
    }
    const [tx, tz] = m.picks;
    sign('hat', x, groundY(x, z), z, m.yaw, 1);
    fallsDue(0.75, 'hatburst', m.by, m.cast, x, z, { size: 3.6, dmg: m.dmg * 1.8 });
    m.place(tx, tz);
    m.yaw = m.pyaw = Math.atan2(m.aim.x - tx, m.aim.z - tz);
  },
  'F1.Chase'(m, k) {
    const mark = nearest(m.by, m.aim.x, m.aim.z, 7, 0, new Set(m.picks)) || m.mark;
    m.picks.push(mark);
    shoot('chaser', m, m.tip(k), towards(mark, m.aim), {
      speed: 11,
      dmg: m.dmg * 1.2,
      splash: 2.4,
      mark,
      lock: 0.42,
      arc: 4 + k * 1.2,
      bend: (k - 1) * 5,
    });
  },
  'F1.Ultimate'(m, k) {
    const hats = hatsOf(m);
    if (k === 0) {
      sign('hats', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, HATS.r, flat(hats));
      for (const [i, [x, z]] of hats.entries())
        fallsDue(HATS.falls[i], 'hatfall', m.by, m.cast, x, z, { size: 2.7, dmg: m.dmg * 0.8 });
      return;
    }
    const [[tx, tz]] = hats;
    const way = Math.atan2(tx - m.aim.x, tz - m.aim.z);
    sign('startide', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, way, HATS.r, flat(hats));
    for (const q of inDisc(m.by, m.aim.x, m.aim.z, HATS.r)) {
      const [dx, dz] = [q.x - m.aim.x, q.z - m.aim.z];
      if (laneSpares(dx, dz, way)) continue;
      hit(m.by, q.key, m.dmg * HATS.dmg);
      const d = Math.hypot(dx, dz) || 1;
      if (firm(q.key)) continue;
      shove(q.key, dx / d, dz / d, 2.4);
      daze(q.key, 1);
    }
  },
  'S03A.Attack'(m) {
    for (let k = -1; k <= 1; k++) {
      const yaw = m.yaw + k * 0.13;
      const from = m.spot(1.6, 3, -0.5 + k * 0.35);
      const to: [number, number, number] = [m.x + Math.sin(yaw) * 16, groundY(m.x, m.z) + 1, m.z + Math.cos(yaw) * 16];
      shoot('page', m, from, to, { speed: 30, dmg: m.dmg * 0.5, through: true, bend: k * 1.4 });
    }
  },
  'S03A.Road'(m) {
    const long = 16;
    sign('road', m.x, groundY(m.x, m.z), m.z, m.yaw, long);
    for (let k = 0; k < 5; k++)
      fallsDue(0.05 + k * 0.12, 'freeze', m.by, m.cast, m.x, m.z, {
        yaw: m.yaw,
        size: k,
        dmg: m.dmg * 0.8,
        keys: [1.5 + (k * long) / 5, 1.5 + ((k + 1) * long) / 5],
      });
  },
  'S03A.Signs'(m) {
    const near = inDisc(m.by, m.aim.x, m.aim.z, 9).filter((q) => q.key > -1e9 && !m.picks.includes(q.key));
    const q = near.find((o) => frosted(o.key)) ?? near[0];
    if (!q) return;
    const last = foe(m.picks[m.picks.length - 1] ?? 0);
    const from = last ? [last.x, groundY(last.x, last.z) + last.y, last.z] : m.spot(1.5, 3.4, 0.4);
    m.picks.push(q.key);
    sign('leapstar', q.x, groundY(q.x, q.z) + q.y, q.z, 0, 1, from);
    hit(m.by, q.key, m.dmg);
    pair('conduct', m.by, q.key, m.dmg * 0.8, m.cast);
  },
  'S03A.Ultimate'(m, k) {
    const road = versesOf(m);
    if (k < 3) {
      const [[x, z], [tx, tz]] = [road[k], road[k + 1]];
      const [yaw, long] = [Math.atan2(tx - x, tz - z), Math.hypot(tx - x, tz - z)];
      sign('verse', x, groundY(x, z), z, yaw, long);
      for (const key of rake(m.by, x, z, yaw, -0.5, long + 0.5, VERSE_BEATS.half, m.dmg * 0.9)) chill(key, 3);
      return;
    }
    if (k < 5) {
      sign('starrun', m.x, groundY(m.x, m.z), m.z, m.yaw, k, flat(road));
      const struck = new Set<number>();
      for (let i = 0; i < 3; i++) {
        const [[x, z], [tx, tz]] = [road[i], road[i + 1]];
        const [yaw, long] = [Math.atan2(tx - x, tz - z), Math.hypot(tx - x, tz - z)];
        rake(m.by, x, z, yaw, -0.5, long + 0.5, VERSE_BEATS.half, m.dmg * 1.1, { struck });
      }
      for (const key of struck) pair('conduct', m.by, key, m.dmg * 0.5, m.cast);
      return;
    }
    sign('galaxy', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, VERSE_BEATS.burst, flat(road));
    blast(m.by, m.aim.x, m.aim.z, VERSE_BEATS.burst, m.dmg * 4, { rim: 0.6, push: 3, stun: 1.2 });
  },
  'S03A.Arise'(m) {
    sign('bloom', m.x, groundY(m.x, m.z), m.z, m.yaw, 8);
    blast(m.by, m.x, m.z, 8, m.dmg * 1.2, { push: 3.5, stun: 0.6 });
  },
  'S07.Attack'(m) {
    sign('disc', ...m.spot(0.8, 2.2, 0), m.yaw, 16);
    rake(m.by, m.x, m.z, m.yaw, 0.6, 16.5, 1.4, m.dmg);
    fallsDue(0.42, 'disc', m.by, m.cast, m.x, m.z, { yaw: m.yaw, dmg: m.dmg * 0.7 });
  },
  'S07.Pull'(m, k) {
    const { x, z } = m.aim;
    if (k === 0) sign('well', x, groundY(x, z), z, m.yaw, 8);
    else {
      sign('collapse', x, groundY(x, z), z, m.yaw, 4.6);
      blast(m.by, x, z, 4.6, m.dmg * 2.2, { rim: 0.7, push: 1.6, stun: 0.8 });
    }
  },
  'S07.Rift'(m) {
    const { x, z } = m.aim;
    sign('rift', x, groundY(x, z), z, m.yaw, 9);
    fallsDue(0.6, 'rift', m.by, m.cast, x, z, { yaw: m.yaw, size: 9, dmg: m.dmg * 2 });
  },
  'S07.Ultimate'(m) {
    const { x, z } = m.aim;
    sign('sunfall', x, groundY(x, z), z, m.yaw, BLACK_SUN.r);
    for (const q of inDisc(m.by, x, z, BLACK_SUN.r)) {
      const [dx, dz] = [q.x - x, q.z - z];
      if (inLane(dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw))) continue;
      hit(m.by, q.key, m.dmg * BLACK_SUN.dmg);
      if (firm(q.key)) continue;
      const d = Math.hypot(dx, dz) || 1;
      shove(q.key, dx / d, dz / d, 2.6);
      daze(q.key, 1.6);
    }
  },
  'S07.Arise'(m, k) {
    sign(k ? 'crowned' : 'gather', m.x, groundY(m.x, m.z), m.z, m.yaw, 9);
    if (k) blast(m.by, m.x, m.z, 9, m.dmg * 1.8, { push: 4, stun: 1 });
  },
} satisfies typeof MAGE_ACTS);

Object.assign(DURING, {
  // the witch is gone into the sky until the true hat opens
  'F1.Ultimate'(m, was, t) {
    if (was >= 1.35 || t < 1.35) return;
    const [[x, z]] = hatsOf(m);
    m.place(x, z);
    m.yaw = m.pyaw = Math.atan2(m.aim.x - x, m.aim.z - z);
  },
  'S07.Pull'(m, _was, t, dt) {
    if (t > 0.6 && t < 1.15) pull(m.by, m.aim.x, m.aim.z, 8, 9 * dt, dt);
  },
  'S07.Ultimate'(m, was) {
    if (was <= 0) sign('dusk', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, BLACK_SUN.r, [m.who]);
  },
} satisfies typeof DURING);

Object.assign(DEEDS, {
  hatburst({ by, x, z, size, dmg }) {
    sign('hatburst', x, groundY(x, z), z, 0, size);
    blast(by, x, z, size, dmg, { push: 1.8, stun: 0.5 });
  },
  hatfall({ by, x, z, size, dmg }) {
    sign('hatfall', x, groundY(x, z), z, 0, size);
    blast(by, x, z, size, dmg, { push: 1.2, stun: 0.4 });
  },
  freeze({ by, x, z, yaw, size, dmg, keys }) {
    const at = (keys[0] + keys[1]) / 2;
    const [px, pz] = [x + Math.sin(yaw) * at, z + Math.cos(yaw) * at];
    sign('frozen', px, groundY(px, pz), pz, yaw, 1 + size * 0.1);
    for (const key of rake(by, x, z, yaw, keys[0], keys[1], 1.6, dmg)) chill(key);
  },
  disc({ by, x, z, yaw, dmg }) {
    rake(by, x, z, yaw, 0.6, 16.5, 1.4, dmg);
  },
  rift({ by, x, z, yaw, size, dmg }) {
    const struck = new Set<number>();
    sign('erupt', x, groundY(x, z), z, yaw, size);
    for (const turn of RIFTS) rake(by, x, z, yaw + turn, -size, size, 1.3, dmg, { struck, push: 1, stun: 0.5 });
  },
} satisfies typeof DEEDS);
/** How the empress's two cracks lie to the way she looks. */
export const RIFTS = [0.6, -0.6] as const;
