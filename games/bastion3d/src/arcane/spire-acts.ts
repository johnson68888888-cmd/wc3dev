// The great spells of the court's towers: a river of fire drawn across a crowd, a bolt out of the sky, a comet of ice,
// one straight beam drawn through a crowd, and stars that fall one after another. Every blow lands where and when it is
// seen to.
import { BLADE, BREATH, COMET, SENTENCE, SKYBOLT, SPIRE, type SpireId, UPHEAVAL } from '../data/arcane-lab.ts';
import type { P3 } from '../sky/act-kit.ts';
import { blast, hit, inDisc } from '../sky/blows.ts';
import type { By } from '../sky/war.ts';
import { daze, firm, shove } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS } from './acts.ts';
import { chainOn } from './acts-rank.ts';
import { chill, pair } from './marks.ts';
import { fallsDue, REALM, sign } from './realm.ts';

interface Shot {
  readonly by: By;
  readonly cast: number;
  readonly dmg: number;
  readonly from: P3;
  readonly to: P3;
  readonly mark: number;
  readonly x: number;
  readonly z: number;
  /** It stands on a spring's ground. */
  readonly linked: boolean;
}
const FULL = Math.PI * 2;
/** Up to three of those struck give back their frost. */
function spend(kind: 'conduct' | 'steam', by: By, x: number, z: number, r: number, dmg: number, cast: number): void {
  let n = 0;
  for (const q of inDisc(by, x, z, r)) if (n < 3 && pair(kind, by, q.key, dmg, cast)) n++;
}
/** The spot in reach with the most foes about it. */
function crowd({ by, x, z, to }: Shot, range: number, r: number): [number, number] {
  const all = inDisc(by, x, z, range).slice(0, 60);
  let best = { n: -1, x: to[0], z: to[2] };
  for (const q of all) {
    const n = all.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) < r).length;
    if (n > best.n) best = { n, x: q.x, z: q.z };
  }
  return [best.x, best.z];
}
function breath(s: Shot): void {
  const [x, z] = crowd(s, SPIRE.T02.range, 6);
  const yaw = Math.atan2(x - s.x, z - s.z);
  const across = yaw + Math.PI / 2;
  sign('breath', x, groundY(x, z), z, across, BREATH.half, s.from);
  for (let k = 0; k < BREATH.beats; k++) {
    const u = (k + 0.5) / BREATH.beats;
    const f = (2 * u - 1) * BREATH.half;
    fallsDue(0.12 + u * BREATH.lasts, 'scorch', s.by, s.cast, x + Math.sin(across) * f, z + Math.cos(across) * f, {
      size: BREATH.r,
      dmg: s.dmg,
    });
  }
  const from = REALM.time + 0.12 + BREATH.lasts * 0.6;
  REALM.strips.push({
    x,
    z,
    yaw: across,
    long: BREATH.half * 2,
    half: 2,
    from,
    until: from + BREATH.burns,
    next: from + 0.4,
    by: s.by,
    cast: s.cast,
    dmg: s.dmg * 0.3,
    seed: (REALM.serial++ * 7) % 997,
  });
}
function skybolt(s: Shot): void {
  chainOn(s, s.from, s.mark, s.linked ? SKYBOLT.linked : SKYBOLT.links, SKYBOLT.reach);
  const [x, z] = crowd(s, SPIRE.T03.range, SKYBOLT.r);
  sign('stormeye', x, groundY(x, z), z, 0, SKYBOLT.r, s.from);
  fallsDue(SKYBOLT.wait, 'skybolt', s.by, s.cast, x, z, { size: SKYBOLT.r, dmg: s.dmg * SKYBOLT.share });
}
function comet(s: Shot): void {
  const [x, z] = crowd(s, SPIRE.T04.range, COMET.r);
  sign('comet', x, groundY(x, z), z, 0, COMET.r, s.from);
  fallsDue(COMET.falls, 'glacier', s.by, s.cast, x, z, { size: COMET.r, dmg: s.dmg });
}
/** The thickest crowd in reach is warned; then the stars fall about it, and the greatest into its middle. */
function starfall(s: Shot): void {
  const [x, z] = crowd(s, SPIRE.T07.range, SENTENCE.r);
  const { warns, stars, apart, last, great, r } = SENTENCE;
  sign('omen', x, groundY(x, z), z, 0, r, s.from);
  for (let k = 0; k < stars; k++) {
    const [px, pz] = starSpot(x, z, k);
    fallsDue(warns + k * apart, 'doom', s.by, s.cast, px, pz, { size: 4.2, dmg: s.dmg });
  }
  fallsDue(warns + stars * apart + last, 'cataclysm', s.by, s.cast, x, z, { size: great, dmg: s.dmg * 3.5 });
}
/** Where star `k` of the constellation over (x, z) hangs and falls. */
export function starSpot(x: number, z: number, k: number): [number, number] {
  const turn = (k * 4 * FULL) / SENTENCE.stars;
  const out = SENTENCE.r * (k % 3 === 0 ? 0.42 : 0.74);
  return [x + Math.sin(turn) * out, z + Math.cos(turn) * out];
}
export const SPIRE_SPELLS: Partial<Record<SpireId, (s: Shot) => void>> = {
  T02: breath,
  T03: skybolt,
  T04: comet,
  T07: starfall,
};
/** How far off the middle the lance looks `u` of the way through its sweep: slow to bite, then hard across. */
export function sweepAt(far: number, u: number): number {
  const half = Math.min(0.75, BLADE.side / far);
  return half * (2 * u * u * (3 - 2 * u) - 1);
}
/** The beam's foot has gone from `a` to `b`: what stood there is struck, and the ground goes up a moment later. */
export function cutAlong(by: By, cast: number, a: [number, number], b: [number, number], dmg: number): void {
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  sign('scar', a[0], groundY(a[0], a[1]), a[1], yaw, Math.hypot(b[0] - a[0], b[1] - a[1]));
  blast(by, b[0], b[1], BLADE.r, dmg, { rim: 0.7, push: 0.5 });
  fallsDue(BLADE.after, 'rupture', by, cast, b[0], b[1], { size: BLADE.r, dmg: dmg * 0.7 });
}
/** The beam has gone out: the furrow swells, and goes up as one. */
export function raiseFurrow(by: By, cast: number, x: number, z: number, yaw: number, far: number, dmg: number): void {
  sign('swelling', x, groundY(x, z), z, yaw, far);
  fallsDue(BLADE.hold, 'upheaval', by, cast, x, z, { yaw, size: far, dmg: dmg * UPHEAVAL.share });
}
/** All in the furrow and close behind it, each once. */
DEEDS.upheaval = ({ by, x, z, yaw, size, dmg }) => {
  sign('upheaval', x, groundY(x, z), z, yaw, size);
  const half = sweepAt(size, 1) + 1.5 / size;
  for (const q of inDisc(by, x, z, size + UPHEAVAL.beyond)) {
    const [dx, dz] = [q.x - x, q.z - z];
    const d = Math.hypot(dx, dz) || 1;
    const off = Math.atan2(dx, dz) - yaw;
    if (d < size - UPHEAVAL.near || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > half) continue;
    hit(by, q.key, dmg);
    if (firm(q.key)) continue;
    shove(q.key, dx / d, dz / d, UPHEAVAL.push);
    daze(q.key, UPHEAVAL.stun);
  }
};
DEEDS.scorch = ({ by, x, z, size, dmg, cast }) => {
  blast(by, x, z, size, dmg, { rim: 0.6, push: 0.4 });
  spend('steam', by, x, z, size, dmg, cast);
};
DEEDS.skybolt = ({ by, x, z, size, dmg, cast }) => {
  sign('skybolt', x, groundY(x, z), z, 0, size);
  blast(by, x, z, size, dmg, { rim: 0.5, push: 2, stun: 0.9 });
  spend('conduct', by, x, z, size, dmg * 0.6, cast);
};
DEEDS.glacier = ({ by, x, z, size, dmg }) => {
  sign('glacier', x, groundY(x, z), z, 0, size);
  blast(by, x, z, size, dmg, { rim: 0.6, push: 1.2, stun: 0.5 });
  for (const q of inDisc(by, x, z, size)) chill(q.key, 3.5);
};
DEEDS.rupture = ({ by, x, z, size, dmg }) => {
  blast(by, x, z, size, dmg, { rim: 0.6, push: 1.6 });
};
DEEDS.doom = ({ by, x, z, size, dmg }) => {
  sign('doom', x, groundY(x, z), z, 0, size);
  blast(by, x, z, size, dmg, { push: 1.2, stun: 0.6 });
};
DEEDS.cataclysm = ({ by, x, z, size, dmg }) => {
  sign('cataclysm', x, groundY(x, z), z, 0, size);
  blast(by, x, z, size, dmg, { rim: 0.6, push: 4.5, stun: 1.2 });
};
