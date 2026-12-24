// The witch's cards: one dealt to a foe's face, three laid face down, one nailed into the ground for the beast, and
// five that become one.
import { ART, DEAL, FIVE, POUNCE, STARSEAL, TRAP } from '../data/arcane-lord.ts';
import { blast, hit, nearest, rake, sector } from '../sky/blows.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, MAGE_ACTS } from './acts.ts';
import type { Mage } from './mage.ts';
import { pair } from './marks.ts';
import { type Due, fallsDue, REALM, sign } from './realm.ts';

/** Deals card `art` from `from` to a place just short of (x, z); it turns over there and its spell breaks out. */
export function dealCard(
  hand: Pick<Mage, 'by' | 'cast'>,
  from: readonly number[],
  [x, z]: readonly [number, number],
  art: number,
  dmg: number,
  mark: number,
): void {
  const [dx, dz] = [x - from[0], z - from[2]];
  const d = Math.hypot(dx, dz) || 1;
  const u = Math.max(0.35, (d - DEAL.short) / d);
  const [px, pz] = [from[0] + dx * u, from[2] + dz * u];
  const yaw = Math.atan2(dx, dz);
  sign('dealt', px, groundY(px, pz), pz, yaw, art, from);
  fallsDue(DEAL.flip, 'spell', hand.by, hand.cast, px, pz, { yaw, size: art, dmg, keys: [mark] });
}
/** How many cards each witch has dealt: sword, flame and bolt come in turn. */
const DEALT = new WeakMap<object, number>();
export const nextCard = (m: object): number => (DEALT.get(m) ?? 0) % 3;
const SPELLS: Record<number, (d: Due) => void> = {
  [ART.sword]({ by, x, z, yaw, dmg }) {
    sign('cardblade', x, groundY(x, z), z, yaw, DEAL.sword);
    sector(by, x - Math.sin(yaw), z - Math.cos(yaw), yaw, DEAL.sword, 1.25, dmg * 1.2, { push: 1.4, stun: 0.3 });
  },
  [ART.flame]({ by, cast, x, z, yaw, dmg }) {
    sign('cardflame', x, groundY(x, z), z, yaw, DEAL.wave);
    for (const key of rake(by, x, z, yaw, -0.5, DEAL.wave, DEAL.half, dmg * 1.1, { push: 0.8 }))
      pair('steam', by, key, dmg * 0.6, cast);
    const mid = DEAL.wave / 2;
    REALM.strips.push({
      x: x + Math.sin(yaw) * mid,
      z: z + Math.cos(yaw) * mid,
      yaw,
      long: DEAL.wave * 0.8,
      half: 1.6,
      from: REALM.time + 0.3,
      until: REALM.time + 2.4,
      next: REALM.time + 0.8,
      by,
      cast,
      dmg: dmg * 0.12,
      seed: (REALM.serial++ * 7) % 997,
    });
  },
  [ART.bolt]({ by, cast, x, z, yaw, dmg, keys }) {
    const struck = new Set<number>();
    const path = [x, groundY(x, z) + 2, z];
    let at = foe(keys[0]) ?? foe(nearest(by, x, z, DEAL.leap));
    for (let k = 0; k < 4 && at; k++) {
      struck.add(at.key);
      path.push(at.x, groundY(at.x, at.z) + at.y, at.z);
      hit(by, at.key, dmg * (k ? 0.65 : 1.4));
      pair('conduct', by, at.key, dmg * 0.6, cast);
      at = foe(nearest(by, at.x, at.z, DEAL.leap, 0, struck));
    }
    sign('cardbolt', x, groundY(x, z), z, yaw, 1, path);
  },
};
/** Where the beast stands in her great move: short of the crowd, on her line to it. */
export function standOf(m: Pick<Mage, 'x' | 'z' | 'aim'>): { x: number; z: number; yaw: number } {
  const [dx, dz] = [m.aim.x - m.x, m.aim.z - m.z];
  const d = Math.hypot(dx, dz) || 1;
  const far = Math.max(4, d - FIVE.before);
  return { x: m.x + (dx / d) * far, z: m.z + (dz / d) * far, yaw: Math.atan2(dx, dz) };
}

Object.assign(MAGE_ACTS, {
  'F1.Attack'(m) {
    const q = foe(m.mark);
    dealCard(m, m.spot(1.6, 3.1, -0.9), q ? [q.x, q.z] : [m.aim.x, m.aim.z], nextCard(m), m.dmg, m.mark);
    DEALT.set(m, nextCard(m) + 1);
  },
  'F1.Lay'(m) {
    const from = m.spot(1.4, 2.4, -0.8);
    for (let k = 0; k < 3; k++) {
      // one where they are, one to each side a little farther on
      const [f, r] = [k ? 1.6 : -0.6, (k === 2 ? -1 : k) * 4.6];
      const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
      const [x, z] = [m.aim.x + f * s - r * c, m.aim.z + f * c + r * s];
      sign('laid', x, groundY(x, z), z, m.yaw + (k - 1) * 0.35, k, from);
      fallsDue(TRAP.arm + k * 0.07, 'trapwait', m.by, m.cast, x, z, {
        yaw: m.yaw + (k - 1) * 0.35,
        dmg: m.dmg * TRAP.dmg,
        keys: [REALM.time + TRAP.lasts],
      });
    }
  },
  'F1.Summon'(m, k) {
    if (k === 0) {
      const [x, y, z] = m.spot(STARSEAL.ahead, 0, 0);
      m.picks = [x, z];
      sign('tossed', x, y, z, m.yaw, 1, m.spot(1.4, 4.4, -0.6));
      return;
    }
    const [x, z] = m.picks;
    const [dx, dz] = [m.aim.x - x, m.aim.z - z];
    const d = Math.hypot(dx, dz);
    const yaw = d > 1.5 ? Math.atan2(dx, dz) : m.yaw;
    const far = Math.min(STARSEAL.farthest, Math.max(STARSEAL.nearest, d));
    const to = [x + Math.sin(yaw) * far, z + Math.cos(yaw) * far];
    sign('seal', x, groundY(x, z), z, yaw, STARSEAL.r, [to[0], groundY(to[0], to[1]), to[1], m.who]);
    fallsDue(STARSEAL.bursts, 'unseal', m.by, m.cast, x, z, { yaw, size: STARSEAL.r, dmg: m.dmg, keys: to });
  },
  'F1.Ultimate'(m, k) {
    const { x, z, yaw } = standOf(m);
    if (k === 0) return;
    if (k === 1) {
      const [px, pz] = [x + Math.sin(yaw) * 3, z + Math.cos(yaw) * 3];
      sign('landed', px, groundY(px, pz), pz, yaw, 8);
      blast(m.by, px, pz, 8, m.dmg * 1.5, { push: 1, stun: 0.6 });
    } else if (k === 2) {
      sign('roar', x, groundY(x, z), z, yaw, FIVE.roar);
      sector(m.by, x, z, yaw, FIVE.roar, 0.95, m.dmg, { push: 1.6, stun: 1.2 });
    } else {
      sign('swept', x, groundY(x, z), z, yaw, FIVE.sweep);
      sector(m.by, x, z, yaw, FIVE.sweep, 1.45, m.dmg * 5, { push: 4, stun: 1 });
    }
  },
} satisfies typeof MAGE_ACTS);
Object.assign(DURING, {
  'F1.Ultimate'(m, was) {
    if (was > 0) return;
    const { x, z, yaw } = standOf(m);
    sign('fivefold', m.x, groundY(m.x, m.z), m.z, yaw, 1, [m.who, x, groundY(x, z), z]);
  },
} satisfies typeof DURING);

const [LANDS_AT, ...RIPS] = POUNCE.hits ?? [];
Object.assign(DEEDS, {
  spell: (d) => SPELLS[d.size]?.(d),
  unseal({ by, cast, x, z, yaw, size, dmg, keys }) {
    const [tx, tz] = keys;
    sign('unseal', x, groundY(x, z), z, yaw, size);
    sign('pounce', x, groundY(x, z), z, yaw, 1, [tx, groundY(tx, tz), tz, by.who]);
    blast(by, x, z, size, dmg * 1.2, { push: 1.5, stun: 0.5 });
    fallsDue(LANDS_AT, 'pounced', by, cast, tx, tz, { yaw, size: STARSEAL.land, dmg: dmg * 2.6 });
    for (const [k, t] of RIPS.entries())
      fallsDue(t, 'ripped', by, cast, tx, tz, { yaw, size: STARSEAL.rip, dmg: dmg * 1.5, keys: [k] });
  },
  pounced({ by, x, z, yaw, size, dmg }) {
    sign('pounced', x, groundY(x, z), z, yaw, size);
    blast(by, x, z, size, dmg, { push: 1.2, stun: 0.9 });
  },
  ripped({ by, x, z, yaw, size, dmg, keys }) {
    sign('ripped', x, groundY(x, z), z, yaw, size, [keys[0]]);
    sector(by, x - Math.sin(yaw) * 1.5, z - Math.cos(yaw) * 1.5, yaw, size, 1.3, dmg, { push: 1.2, stun: 0.4 });
  },
} satisfies typeof DEEDS);
