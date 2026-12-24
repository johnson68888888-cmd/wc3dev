// The empress's judgements: her disc along a line and back, a well that falls in, a walk through them that nobody sees,
// and the black sun.
import { BLACK_SUN, CARDSHOT, DARKWELL, inLane, MOMENT, SUNDISC, WRECK } from '../data/arcane-lord.ts';
import { blast, hit, inDisc, pull, rake } from '../sky/blows.ts';
import { daze, firm, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, MAGE_ACTS } from './acts.ts';
import type { Mage } from './mage.ts';
import { chill } from './marks.ts';
import { type Due, fallsDue, sign } from './realm.ts';
import { accompany, turnIn } from './trio.ts';

/** Whether `q` stands in a lane of the black sun that fell on (x, z). */
const spared = (q: { x: number; z: number }, x: number, z: number, yaw: number): boolean =>
  inLane((q.x - x) * Math.cos(yaw) - (q.z - z) * Math.sin(yaw));
/** One of the cards left standing strikes at somebody in the shadow; each looks for another. */
function cardshot({ by, x, z, yaw, dmg, keys: [k] }: Due): void {
  const { f, r, art, dmg: worth } = WRECK[k];
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const from = [x + s * f - c * r, z + c * f + s * r];
  const all = inDisc(by, x, z, BLACK_SUN.r).filter((q) => !spared(q, x, z, yaw));
  const at = all[(k * 5) % Math.max(1, all.length)] ?? { x: x + (from[0] - x) * 0.25, z: z + (from[1] - z) * 0.25 };
  const way = Math.atan2(at.x - from[0], at.z - from[1]);
  sign('cardshot', at.x, groundY(at.x, at.z), at.z, way, art, [
    from[0],
    groundY(from[0], from[1]) + 2.4,
    from[1],
    worth > 2 ? 1.6 : 1,
  ]);
  for (const q of inDisc(by, at.x, at.z, CARDSHOT)) {
    if (spared(q, x, z, yaw)) continue;
    hit(by, q.key, dmg);
    if (!firm(q.key)) daze(q.key, 0.35);
  }
}
/** She leaves: they stand as if struck still while the cuts are laid through them. */
function stepOut(m: Mage): void {
  const { x, z } = m.aim;
  const yaw = Math.atan2(x - m.x, z - m.z);
  m.picks = [x + Math.sin(yaw) * MOMENT.past, z + Math.cos(yaw) * MOMENT.past];
  sign('stepout', m.x, groundY(m.x, m.z), m.z, yaw);
  sign('thousand', x, groundY(x, z), z, yaw, MOMENT.r, [m.who]);
  for (const q of inDisc(m.by, x, z, MOMENT.r)) if (!firm(q.key)) daze(q.key, MOMENT.snap + 0.2);
  for (let k = 0; k < 3; k++)
    fallsDue(0.1 + k * MOMENT.every * 3, 'nick', m.by, m.cast, x, z, { size: MOMENT.r, dmg: m.dmg * 0.35 });
}
Object.assign(MAGE_ACTS, {
  'S07.Attack'(m) {
    const side = turnIn(m.who);
    sign('disc', ...m.spot(0.8, 2.2, 0), m.yaw, SUNDISC.far);
    sign(side > 0 ? 'suncards' : 'sunice', m.x, groundY(m.x, m.z), m.z, m.yaw, SUNDISC.far);
    rake(m.by, m.x, m.z, m.yaw, 0.6, SUNDISC.far, SUNDISC.half, m.dmg);
    fallsDue(SUNDISC.again, 'reap', m.by, m.cast, m.x, m.z, { yaw: m.yaw, dmg: m.dmg * 1.1, keys: [side] });
  },
  'S07.Pull'(m, k) {
    const { x, z } = m.aim;
    if (k === 0) sign('well', x, groundY(x, z), z, m.yaw, DARKWELL.r);
    else {
      sign('collapse', x, groundY(x, z), z, m.yaw, DARKWELL.blast);
      blast(m.by, x, z, DARKWELL.blast, m.dmg * 2.8, { rim: 0.7, push: 1.6, stun: 0.8 });
      for (const q of inDisc(m.by, x, z, DARKWELL.blast)) if (!firm(q.key)) chill(q.key, 3);
    }
  },
  'S07.Flash'(m, k) {
    if (k === 0) {
      stepOut(m);
      return;
    }
    if (k === 1) {
      const [x, z] = m.picks;
      m.place(x, z);
      m.yaw = m.pyaw = Math.atan2(x - m.aim.x, z - m.aim.z);
      sign('stepin', x, groundY(x, z), z, m.yaw);
      return;
    }
    const { x, z } = m.aim;
    sign('sundered', x, groundY(x, z), z, m.yaw, MOMENT.r);
    blast(m.by, x, z, MOMENT.r, m.dmg * 4, { rim: 0.8, push: 2.2, stun: 1 });
  },
  'S07.Ultimate'(m) {
    const { x, z } = m.aim;
    for (const [k, card] of WRECK.entries())
      fallsDue(card.at, 'cardshot', m.by, m.cast, x, z, { yaw: m.yaw, dmg: m.dmg * card.dmg, keys: [k] });
    sign('sunfall', x, groundY(x, z), z, m.yaw, BLACK_SUN.r);
    for (const q of inDisc(m.by, x, z, BLACK_SUN.r)) {
      const [dx, dz] = [q.x - x, q.z - z];
      if (spared(q, x, z, m.yaw)) continue;
      hit(m.by, q.key, m.dmg * BLACK_SUN.dmg * BLACK_SUN.fed);
      if (firm(q.key)) continue;
      const d = Math.hypot(dx, dz) || 1;
      shove(q.key, dx / d, dz / d, 2.6);
      daze(q.key, 1.6);
    }
  },
  'S07.Arise'(m, k) {
    sign(k ? 'crowned' : 'gather', m.x, groundY(m.x, m.z), m.z, m.yaw, 9);
    if (!k) return;
    blast(m.by, m.x, m.z, 9, m.dmg * 1.8, { push: 4, stun: 1 });
    accompany(m);
  },
} satisfies typeof MAGE_ACTS);
/** She goes down with her sun, her palm on it all the way. */
function bear(m: Mage, was: number, t: number): void {
  const { drops, land, palm } = BLACK_SUN;
  if (t <= drops || was >= land) return;
  const [dx, dz] = [m.aim.x - m.x, m.aim.z - m.z];
  const d = Math.hypot(dx, dz) || 1;
  const by = Math.max(0, d - palm) * Math.min(1, (t - was) / (land - was));
  m.x += (dx / d) * by;
  m.z += (dz / d) * by;
}
Object.assign(DURING, {
  'S07.Pull'(m, _was, t, dt) {
    if (t > 0.6 && t < 1.15) pull(m.by, m.aim.x, m.aim.z, DARKWELL.r, 17 * dt, dt);
  },
  'S07.Ultimate'(m, was, t) {
    bear(m, was, t);
    if (was <= 0) sign('dusk', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, BLACK_SUN.r, [m.who]);
  },
} satisfies typeof DURING);
Object.assign(DEEDS, {
  cardshot,
  reap({ by, x, z, yaw, dmg, keys }) {
    const all = rake(by, x, z, yaw, 0.6, SUNDISC.far, SUNDISC.reap, dmg);
    if (keys[0] < 0) for (const key of all) if (!firm(key)) chill(key, 2.5);
  },
  nick: ({ by, x, z, size, dmg }) => void blast(by, x, z, size, dmg, {}),
} satisfies typeof DEEDS);
