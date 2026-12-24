// The empress's judgements: her disc along a line and back, a well that falls in, a walk through them that nobody sees,
// and the black sun.
import { BLACK_SUN, inLane, MOMENT } from '../data/arcane-lord.ts';
import { blast, hit, inDisc, pull, rake } from '../sky/blows.ts';
import { daze, firm, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, MAGE_ACTS } from './acts.ts';
import type { Mage } from './mage.ts';
import { fallsDue, sign } from './realm.ts';
import { accompany } from './trio.ts';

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
    blast(m.by, x, z, MOMENT.r, m.dmg * 3.4, { rim: 0.8, push: 2.2, stun: 1 });
  },
  'S07.Ultimate'(m) {
    const { x, z } = m.aim;
    sign('sunfall', x, groundY(x, z), z, m.yaw, BLACK_SUN.r);
    for (const q of inDisc(m.by, x, z, BLACK_SUN.r)) {
      const [dx, dz] = [q.x - x, q.z - z];
      if (inLane(dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw))) continue;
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
Object.assign(DURING, {
  'S07.Pull'(m, _was, t, dt) {
    if (t > 0.6 && t < 1.15) pull(m.by, m.aim.x, m.aim.z, 8, 9 * dt, dt);
  },
  'S07.Ultimate'(m, was) {
    if (was <= 0) sign('dusk', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, BLACK_SUN.r, [m.who]);
  },
} satisfies typeof DURING);
Object.assign(DEEDS, {
  disc: ({ by, x, z, yaw, dmg }) => void rake(by, x, z, yaw, 0.6, 16.5, 1.4, dmg),
  nick: ({ by, x, z, size, dmg }) => void blast(by, x, z, size, dmg, {}),
} satisfies typeof DEEDS);
