// What the six ranks do: they set alight, chain, freeze, pick off, hold and mend.
import { blast, hit, inDisc, rake, sector } from '../sky/blows.ts';
import { foe, patients, restore } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { LANDS, MAGE_ACTS, WANTS } from './acts.ts';
import { shoot, towards } from './flight.ts';
import type { Mage } from './mage.ts';
import { chill, frosted, pair } from './marks.ts';
import { REALM, sign } from './realm.ts';
import { MAGES, mageBy } from './roster.ts';
import { raiseWard } from './wards.ts';

/** A bolt from `from` to `key` and on to `more` others near it, frost first and nobody twice. */
export function chainOn(
  m: Pick<Mage, 'by' | 'cast' | 'dmg'>,
  from: readonly number[],
  key: number,
  more: number,
  reach = 5.5,
): void {
  const seen = new Set<number>();
  let at = from;
  let next = key;
  for (let k = 0; k <= more && next; k++) {
    const q = foe(next);
    if (!q) return;
    seen.add(next);
    const to = [q.x, groundY(q.x, q.z) + q.y, q.z];
    sign('link', to[0], to[1], to[2], 0, k ? 0.8 : 1, [...at]);
    hit(m.by, next, m.dmg * (1 - k * 0.15));
    pair('conduct', m.by, next, m.dmg * 1.4, m.cast);
    at = to;
    const near = inDisc(m.by, q.x, q.z, reach, seen).filter((o) => o.key > -1e9);
    next = (near.find((o) => frosted(o.key)) ?? near[0])?.key ?? 0;
  }
}
/** Friends of `m` who have lost blood, the worst first: `who` one of the court, or `key` one of the match's. */
interface Hurt {
  who: number;
  key: number;
  x: number;
  y: number;
  z: number;
  share: number;
  full: number;
}
function hurt(m: Mage, r: number): Hurt[] {
  // whoever has a body in the match is among its wounded
  const own = MAGES.filter((o) => o !== m && !o.key && o.f === m.f && !o.down && !o.ghost && o.hp < o.whole * 0.99)
    .filter((o) => Math.hypot(o.x - m.x, o.z - m.z) < r)
    .map((o) => ({
      who: o.who,
      key: 0,
      x: o.x,
      y: groundY(o.x, o.z) + o.kin.high,
      z: o.z,
      share: o.hp / o.whole,
      full: o.whole,
    }));
  const men = patients(m.f, m.x, m.z, r)
    .filter((p) => p.full < 1e6 && p.key !== m.key)
    .map((p) => ({ who: 0, key: p.key, x: p.x, y: groundY(p.x, p.z) + p.y, z: p.z, share: p.share, full: p.full }));
  return [...own, ...men].sort((a, b) => a.share - b.share || a.who - b.who || a.key - b.key);
}
function mendOne(q: Hurt, by: number): void {
  if (q.who) mageBy(q.who)?.heal(by);
  else REALM.healed += restore(q.key, by);
}

Object.assign(MAGE_ACTS, {
  'U01.Attack': (m) =>
    shoot('ember', m, m.tip(0), towards(m.mark, m.aim), { speed: 17, dmg: m.dmg, splash: 1.3, mark: m.mark, arc: 0.8 }),
  'U01.Skill'(m) {
    sign('firering', m.x, groundY(m.x, m.z), m.z, m.yaw, 5);
    const near = inDisc(m.by, m.x, m.z, 5);
    blast(m.by, m.x, m.z, 5, m.dmg * 2, { rim: 0.8, push: 1.6 });
    for (const q of near) pair('steam', m.by, q.key, m.dmg * 1.5, m.cast);
  },
  'U02.Attack': (m) => chainOn(m, m.tip(0), m.mark, 2),
  'U02.Skill'(m, k) {
    if (k === 0) sign('drawn', ...m.tip(0), m.yaw, 1);
    else chainOn({ by: m.by, cast: m.cast, dmg: m.dmg * 2.2 }, m.tip(1), m.mark, 3, 6.5);
  },
  'U03.Attack': (m) => shoot('icicle', m, m.tip(0), towards(m.mark, m.aim), { speed: 20, dmg: m.dmg, mark: m.mark }),
  'U03.Skill'(m) {
    sign('coldfan', ...m.tip(0), m.yaw, 6.5);
    for (const key of sector(m.by, m.x, m.z, m.yaw, 6.5, 0.6, m.dmg * 1.3)) chill(key, 3.5);
  },
  'U04.Attack': (m) =>
    shoot('arrow', m, m.spot(0.5, 1.45, 0.1), towards(m.mark, m.aim), { speed: 42, dmg: m.dmg, mark: m.mark }),
  'U04.Skill'(m) {
    const from = m.spot(0.6, 1.1, 0.1);
    sign('longshot', ...from, m.yaw, 20);
    rake(m.by, m.x, m.z, m.yaw, 0.5, 20, 0.75, m.dmg * 3, { push: 1 });
  },
  'U05.Attack'(m) {
    sign('knuckle', ...m.spot(1.2, 1.2, 0.1), m.yaw, 1);
    sector(m.by, m.x, m.z, m.yaw, 2.6, 0.6, m.dmg, { push: 0.7 });
  },
  'U05.Skill'(m) {
    raiseWard({ who: m.who, f: m.f, x: m.x, z: m.z, yaw: m.yaw, r: 2.6, half: 1.5, until: REALM.time + 4, left: 8 });
    m.shield = m.whole * 0.35;
    m.shieldEnds = REALM.time + 4;
    sign('guard', m.x, groundY(m.x, m.z), m.z, m.yaw, 2.6);
  },
  'U06.Attack'(m) {
    const [q] = hurt(m, 12);
    if (!q) return;
    sign('ray', q.x, q.y, q.z, m.yaw, 1, [...m.spot(0.7, 1.35, 0), q.who, q.key]);
    mendOne(q, m.dmg);
  },
  'U06.Skill'(m) {
    for (const q of hurt(m, 12).slice(0, 5)) {
      sign('hymn', q.x, q.y, q.z, m.yaw, 1, [...m.spot(0.7, 1.4, 0), q.who, q.key]);
      mendOne(q, m.dmg * 1.6);
    }
  },
} satisfies typeof MAGE_ACTS);

/** She looks for the wounded, and does nothing while there are none. */
const tends = (m: Mage): boolean => {
  const [q] = hurt(m, 12);
  if (!q) return false;
  m.mark = 0;
  Object.assign(m.aim, { x: q.x, z: q.z });
  return true;
};
WANTS['U06.Attack'] = tends;
WANTS['U06.Skill'] = (m) => hurt(m, 12).length > 1 && tends(m);
LANDS.ember = (s, key) => {
  if (key && pair('steam', s.by, key, s.dmg * 1.4, s.cast)) return;
  if (REALM.strips.length < 24)
    REALM.strips.push({
      x: s.x,
      z: s.z,
      yaw: 0,
      long: 1.6,
      half: 0.8,
      from: REALM.time,
      until: REALM.time + 2.4,
      next: REALM.time + 0.4,
      by: s.by,
      cast: s.cast,
      dmg: s.dmg * 0.25,
      seed: s.seed,
    });
};
LANDS.icicle = (_s, key) => {
  if (key) chill(key);
};
