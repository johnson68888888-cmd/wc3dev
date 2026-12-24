// The empress needs neither card nor book: a cut that burns afterwards, a fist full of ground, her two former selves,
// and a dead star.
import { DEAD_STAR, inLane, STROKE } from '../data/arcane-lord.ts';
import { blast, hit, inDisc, nearest, pull, rake } from '../sky/blows.ts';
import { daze, firm, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, MAGE_ACTS, WANTS } from './acts.ts';
import type { Mage } from './mage.ts';
import { sweepOut } from './page-blows.ts';
import { fallsDue, sign } from './realm.ts';
import { callTrio, trioOf } from './trio.ts';

const GRIP = 7.5;
/** All on the star's ground but whoever stands in one of the two sunbeams. */
function underStar(m: Mage, dmg: number, push: number, stun: number): void {
  const { x, z } = m.aim;
  for (const q of inDisc(m.by, x, z, DEAD_STAR.r)) {
    const [dx, dz] = [q.x - x, q.z - z];
    if (inLane(dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw))) continue;
    hit(m.by, q.key, m.dmg * dmg);
    if (firm(q.key)) continue;
    const d = Math.hypot(dx, dz) || 1;
    if (push) shove(q.key, dx / d, dz / d, push);
    daze(q.key, stun);
  }
}
Object.assign(MAGE_ACTS, {
  'S07.Attack'(m) {
    const at = { x: m.x + Math.sin(m.yaw), z: m.z + Math.cos(m.yaw), yaw: m.yaw };
    sign('blackcut', at.x, groundY(at.x, at.z), at.z, m.yaw, STROKE.far, [m.cast % 2 ? 1 : -1]);
    sweepOut(m, at, { far: STROKE.far, half: STROKE.night, lasts: STROKE.lasts * 0.8 }, m.dmg);
    fallsDue(0.55, 'scorch', m.by, m.cast, at.x, at.z, { yaw: m.yaw, dmg: m.dmg * 0.7 });
  },
  'S07.Pull'(m, k) {
    const { x, z } = m.aim;
    if (k === 0) {
      sign('torn', x, groundY(x, z), z, m.yaw, GRIP);
      for (const q of inDisc(m.by, x, z, GRIP)) if (!firm(q.key)) daze(q.key, 0.7);
      return;
    }
    sign('flung', x, groundY(x, z), z, m.yaw, 5.8);
    blast(m.by, x, z, 5.8, m.dmg * 2.6, { rim: 0.7, push: 2.4, stun: 0.9 });
  },
  'S07.Trinity'(m) {
    callTrio(m);
    sign('trinity', m.x, groundY(m.x, m.z), m.z, m.yaw, 1);
  },
  'S07.Ultimate'(m, k) {
    const { x, z } = m.aim;
    sign(k ? 'burst' : 'crushed', x, groundY(x, z), z, m.yaw, DEAD_STAR.r);
    if (k) underStar(m, 6.5, 3, 1.6);
    else underStar(m, 3, 0, 0.8);
  },
  'S07.Arise'(m, k) {
    sign(k ? 'crowned' : 'gather', m.x, groundY(m.x, m.z), m.z, m.yaw, 9);
    if (k) blast(m.by, m.x, m.z, 9, m.dmg * 1.8, { push: 4, stun: 1 });
  },
} satisfies typeof MAGE_ACTS);
Object.assign(DURING, {
  'S07.Pull'(m, _was, t, dt) {
    if (t > 0.6 && t < 1.05) pull(m.by, m.aim.x, m.aim.z, GRIP + 0.5, 9 * dt, dt);
  },
  'S07.Ultimate'(m, was) {
    if (was <= 0) sign('deadstar', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, DEAD_STAR.r, [m.who]);
  },
} satisfies typeof DURING);
/** Not while they still stand beside her. */
WANTS['S07.Trinity'] = (m) => {
  if (trioOf(m)) return false;
  m.mark = nearest(m.by, m.x, m.z, 18) || m.mark;
  return !!m.mark;
};
DEEDS.scorch = ({ by, x, z, yaw, dmg }) => {
  sign('scorch', x, groundY(x, z), z, yaw, STROKE.far);
  rake(by, x, z, yaw, 0.5, STROKE.far, STROKE.night, dmg);
};
