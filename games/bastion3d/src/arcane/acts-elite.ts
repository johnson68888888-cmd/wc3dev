// What the archmages of fire, frost, law and thunder do.
import { blast, hit, inDisc, nearest, rake, sector } from '../sky/blows.ts';
import { firm, foe, lifeOf, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, LANDS, MAGE_ACTS } from './acts.ts';
import { shoot, towards } from './flight.ts';
import type { Mage } from './mage.ts';
import { chill, EMBERS, frosted, hexJolt, layer, layers, pair, SEALS } from './marks.ts';
import { fallsDue, REALM, sign } from './realm.ts';
import { dropWards, raiseWard, wardsOf } from './wards.ts';

const strip = (m: Mage, x: number, z: number, yaw: number, long: number, half: number, wait: number, lasts: number) =>
  REALM.strips.push({
    x,
    z,
    yaw,
    long,
    half,
    from: REALM.time + wait,
    until: REALM.time + wait + lasts,
    next: REALM.time + wait,
    by: m.by,
    cast: m.cast,
    dmg: m.dmg * 0.35,
    seed: (REALM.serial++ * 7) % 997,
  });
/** The panes of the court of heaven: metres ahead of him, to his right, how far each is turned. */
export const PANES = [-2, -1, 0, 1, 2].map((k) => ({
  ahead: 3 - Math.abs(k) * 0.55,
  right: k * 2.3,
  turn: -k * 0.17,
}));
/** Where the two walls of the folding wings start, to each side of the middle, and how long they are. */
export const WINGS = { side: 6.5, long: 13 } as const;
const STORED = 0.7;

Object.assign(MAGE_ACTS, {
  'E01S.Attack': (m) =>
    shoot('feather', m, m.tip(0), towards(m.mark, m.aim), {
      speed: 24,
      dmg: m.dmg,
      splash: 1.2,
      mark: m.mark,
      arc: 0.7,
    }),
  'E01S.Wall'(m) {
    const d = Math.min(8, Math.max(4, Math.hypot(m.aim.x - m.x, m.aim.z - m.z)));
    const [x, , z] = m.spot(d, 0, 0);
    sign('firewall', x, groundY(x, z), z, m.yaw + Math.PI / 2, 13);
    strip(m, x, z, m.yaw + Math.PI / 2, 13, 1.1, 0.1, 5);
  },
  'E01S.Wind'(m) {
    sign('firewind', m.x, groundY(m.x, m.z), m.z, m.yaw, 11);
    for (const key of sector(m.by, m.x, m.z, m.yaw, 11, 0.55, m.dmg * 1.7, { push: 4 }))
      pair('steam', m.by, key, m.dmg, m.cast);
  },
  'E01S.Ultimate'(m, k) {
    const { x, z } = m.aim;
    if (k === 0) sign('wings', x, groundY(x, z), z, m.yaw, WINGS.side, [m.who]);
    else {
      sign('fold', x, groundY(x, z), z, m.yaw, WINGS.side);
      const { side, long } = WINGS;
      rake(m.by, x, z, m.yaw, -long / 2, long / 2, side, m.dmg * 2.2, { push: 0.6 });
      rake(m.by, x, z, m.yaw, -long / 2, long / 2, 1.8, m.dmg * 3.6, { push: 2, stun: 1 });
      strip(m, x, z, m.yaw, long, 1.4, 0.1, 3.5);
    }
  },
  'E02R.Attack': (m) =>
    shoot('cone', m, m.tip(0), towards(m.mark, m.aim), { speed: 26, dmg: m.dmg, mark: m.mark, splash: 1 }),
  'E02R.Ground'(m) {
    sign('tundra', m.x, groundY(m.x, m.z), m.z, m.yaw, 9.5);
    for (const key of sector(m.by, m.x, m.z, m.yaw, 9.5, 0.75, m.dmg * 1.1, { stun: 1.6 })) chill(key, 4);
  },
  'E02R.Prison'(m, k) {
    const all = inDisc(m.by, m.aim.x, m.aim.z, 8).filter((q) => q.key > -1e9);
    const marked = all.filter((q) => frosted(q.key));
    const picks = [...marked, ...all.filter((q) => !marked.includes(q))].slice(k * 4, k * 4 + 4);
    for (const q of picks) {
      const y = groundY(q.x, q.z);
      sign('lance', q.x, y, q.z, m.yaw, frosted(q.key) ? 1.5 : 1);
      hit(m.by, q.key, m.dmg * (frosted(q.key) ? 2.2 : 1.3));
      chill(q.key);
    }
  },
  'E02R.Ultimate'(m, k) {
    const { x, z } = m.aim;
    if (k === 0) {
      sign('burial', x, groundY(x, z), z, m.yaw, 7, [m.who]);
      blast(m.by, x, z, 7, m.dmg, { rim: 1, stun: 1.5 });
      for (const q of inDisc(m.by, x, z, 7)) if (!firm(q.key)) chill(q.key, 4);
    } else {
      sign('shatter', x, groundY(x, z), z, m.yaw, 7);
      blast(m.by, x, z, 7.5, m.dmg * 4.2, { rim: 0.8, push: 3 });
    }
  },
  'E03R.Attack'(m) {
    sign('fist', ...m.spot(1.9, 1.7, 0.2), m.yaw, 3.6);
    sector(m.by, m.x, m.z, m.yaw, 4.2, 0.7, m.dmg, { push: 1.4 });
  },
  'E03R.Law'(m) {
    dropWards(m.who);
    raiseWard({
      who: m.who,
      f: m.f,
      x: m.x,
      z: m.z,
      yaw: m.yaw,
      r: 3.4,
      half: 1.05,
      until: REALM.time + 5,
      left: 14,
    });
    sign('law', m.x, groundY(m.x, m.z), m.z, m.yaw, 3.4);
  },
  'E03R.Charge'(m, k) {
    if (k === 0) sign('brace', m.x, groundY(m.x, m.z), m.z, m.yaw, 1);
    else {
      sign('ram', ...m.spot(2, 0, 0), m.yaw, 5);
      sector(m.by, m.x, m.z, m.yaw, 5.5, 0.8, m.dmg * 1.8, { push: 5, stun: 0.9 });
    }
  },
  'E03R.Ultimate'(m, k) {
    if (k === 0) {
      const had = wardsOf(m.who).reduce((n, w) => n + w.held, 0);
      m.store += had;
      dropWards(m.who);
      raiseWard({
        who: m.who,
        f: m.f,
        x: m.x,
        z: m.z,
        yaw: m.yaw,
        r: 4.4,
        half: 1.35,
        until: REALM.time + 1.3,
        left: 24,
      });
      sign('court', m.x, groundY(m.x, m.z), m.z, m.yaw, 18, [m.who]);
      return;
    }
    m.store += wardsOf(m.who).reduce((n, w) => n + w.held, 0);
    dropWards(m.who);
    // what it gives back has a limit, however much was thrown at it
    const back = Math.min(m.dmg * 4, m.store * STORED);
    m.store = 0;
    sign('volley', m.x, groundY(m.x, m.z), m.z, m.yaw, 18, [back / (m.dmg * 4)]);
    const struck = new Set<number>();
    for (const p of PANES) {
      const [x, , z] = m.spot(p.ahead, 0, p.right);
      rake(m.by, x, z, m.yaw + p.turn, 0, 18, 1.1, m.dmg * 2.6 + back, { struck, push: 2.5, stun: 0.6 });
    }
  },
  'E04R.Attack'(m) {
    const [x, y, z] = towards(m.mark, m.aim);
    sign('finger', x, y, z, m.yaw, 1, m.tip(0));
    hit(m.by, m.mark, m.dmg);
    if (firm(m.mark) || lifeOf(m.mark) > 900) layer(SEALS, m.mark, 3);
    pair('conduct', m.by, m.mark, m.dmg, m.cast);
  },
  'E04R.Lock'(m) {
    const q = foe(m.mark);
    if (!q) return;
    sign('cage', q.x, groundY(q.x, q.z), q.z, m.yaw, 1 + q.r, [q.key]);
    hit(m.by, q.key, m.dmg * 1.6);
    hexJolt(q.key, 2.2);
    layer(SEALS, q.key, 3, 3);
  },
  'E04R.Pierce'(m, k) {
    const side = k ? 1 : -1;
    const [x, , z] = m.spot(0.8, 0, side * 2.4);
    const yaw = Math.atan2(m.aim.x - x, m.aim.z - z);
    sign('pierce', x, groundY(x, z) + 1.6, z, yaw, 18);
    for (const key of rake(m.by, x, z, yaw, 0, 18, 1, m.dmg * 1.5, { stun: 0.8 }))
      pair('conduct', m.by, key, m.dmg * 0.8, m.cast);
  },
  'E04R.Ultimate'(m, k) {
    const { x, z } = m.aim;
    const sealed = inDisc(m.by, x, z, 12).filter((q) => layers(SEALS, q.key) > 0);
    if (k === 0) {
      const path = sealed.slice(0, 8).flatMap((q) => [q.x, groundY(q.x, q.z) + q.y, q.z]);
      sign('converge', x, groundY(x, z), z, m.yaw, 5.5, path);
      return;
    }
    const n = sealed.reduce((sum, q) => sum + layers(SEALS, q.key), 0);
    for (const q of sealed) SEALS.delete(q.key);
    sign('downfall', x, groundY(x, z), z, m.yaw, 5.5, [Math.min(1, n / 9)]);
    blast(m.by, x, z, 5.5, m.dmg * (4.5 + Math.min(9, n) * 0.35), { rim: 0.6, push: 2.5, stun: 1.4 });
  },
} satisfies typeof MAGE_ACTS);

Object.assign(DURING, {
  // behind his slab he walks them back
  'E03R.Charge'(m, _was, t, dt) {
    if (t < 0.55 || t > 1.35) return;
    const by = 8 * dt;
    m.x += Math.sin(m.yaw) * by;
    m.z += Math.cos(m.yaw) * by;
    for (const q of inDisc(m.by, m.x + Math.sin(m.yaw) * 1.6, m.z + Math.cos(m.yaw) * 1.6, 1.8))
      if (!firm(q.key)) shove(q.key, Math.sin(m.yaw), Math.cos(m.yaw), by * 1.15);
  },
  'E01S.Ultimate'(m, _was, t, dt) {
    // she comes down on them
    if (t < 1.35 || t > 1.75) return;
    const d = Math.hypot(m.aim.x - m.x, m.aim.z - m.z);
    if (d < 3.2) return;
    const by = Math.min(d - 3.2, 14 * dt);
    m.x += ((m.aim.x - m.x) / d) * by;
    m.z += ((m.aim.z - m.z) / d) * by;
  },
} satisfies typeof DURING);

/** Five layers of embers go up at once. */
LANDS.feather = (s, key) => {
  const near = key || nearest(s.by, s.x, s.z, 1.5);
  if (!near) return;
  pair('steam', s.by, near, s.dmg, s.cast);
  if (layer(EMBERS, near, 5) < 5) return;
  EMBERS.delete(near);
  fallsDue(0.12, 'embers', s.by, s.cast, s.x, s.z, { size: 3, dmg: s.dmg * 2.4 });
};
LANDS.cone = (_s, key) => {
  if (key) chill(key);
};
DEEDS.embers = ({ by, x, z, size, dmg }) => {
  sign('emberburst', x, groundY(x, z), z, 0, size);
  blast(by, x, z, size, dmg, { push: 1.2 });
};
