// Cards laid face down: each waits for a step, stands up, drags whoever is near to it on its chains, and bursts. The
// witch changes places with one when somebody gets too close to her.
import { TRAP } from '../data/arcane-lord.ts';
import { blast, inDisc, nearest, pull } from '../sky/blows.ts';
import { daze, firm } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS } from './acts.ts';
import type { Mage } from './mage.ts';
import { atEase } from './mage-kit.ts';
import { fallsDue, REALM, sign } from './realm.ts';

const LOOK = 0.1;
const HAULS = 9;
const HAUL = 0.05;
Object.assign(DEEDS, {
  trapwait(d) {
    const { by, cast, x, z, yaw, dmg, keys } = d;
    if (!nearest(by, x, z, TRAP.near)) {
      if (REALM.time >= keys[0]) sign('trapgone', x, groundY(x, z), z, yaw);
      else fallsDue(LOOK, 'trapwait', by, cast, x, z, { yaw, dmg, keys });
      return;
    }
    const caught = inDisc(by, x, z, TRAP.grab)
      .filter((q) => q.key > -1e9)
      .sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z))
      .slice(0, TRAP.chains);
    for (const q of caught) if (!firm(q.key)) daze(q.key, TRAP.blow + 0.2);
    sign(
      'sprung',
      x,
      groundY(x, z),
      z,
      yaw,
      1,
      caught.flatMap((q) => [q.x, groundY(q.x, q.z) + q.y, q.z, q.key]),
    );
    for (let k = 0; k < HAULS; k++) fallsDue(0.26 + k * HAUL, 'haul', by, cast, x, z);
    fallsDue(TRAP.blow, 'trapblow', by, cast, x, z, { size: TRAP.r, dmg });
  },
  haul: ({ by, x, z }) => pull(by, x, z, TRAP.grab, 0.6, HAUL),
  trapblow({ by, x, z, size, dmg }) {
    sign('trapblow', x, groundY(x, z), z, 0, size);
    blast(by, x, z, size, dmg, { push: 1.6, stun: 0.5 });
  },
} satisfies typeof DEEDS);

/** Pressed between two moves, she is where her farthest card lay, and the card is where she stood. */
export function slipAway(m: Mage): void {
  if (m.id !== 'F1' || !atEase(m.clip)) return;
  const own = REALM.due.filter((d) => d.deed === 'trapwait' && d.by.who === m.who);
  if (!own.length || !nearest(m.by, m.x, m.z, TRAP.press)) return;
  const far = (d: { x: number; z: number }): number => Math.hypot(d.x - m.x, d.z - m.z);
  const to = own.reduce((a, b) => (far(b) > far(a) ? b : a));
  if (far(to) < TRAP.press + 1.5) return;
  const { x, z } = m;
  REALM.due = REALM.due.filter((d) => d !== to);
  sign('trapgone', to.x, groundY(to.x, to.z), to.z, to.yaw);
  sign('traded', x, groundY(x, z), z, m.yaw, 1, [to.x, groundY(to.x, to.z), to.z]);
  fallsDue(0.12, 'trapwait', m.by, to.cast, x, z, { yaw: to.yaw, dmg: to.dmg, keys: to.keys });
  m.place(to.x, to.z);
}
