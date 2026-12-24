// The star goddess writes on the field: a stroke that cuts, a page of winter, a page of thunder, and the last chapter,
// a book that opens under them and shuts.
import { GRIMOIRE, PAGE, PEAKS, STROKE } from '../data/arcane-lord.ts';
import { blast, hit, inDisc, rake } from '../sky/blows.ts';
import { slow } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, DURING, MAGE_ACTS } from './acts.ts';
import type { Mage } from './mage.ts';
import { chill, frosted, pair } from './marks.ts';
import { onPage, sweepOut } from './page-blows.ts';
import { fallsDue, sign } from './realm.ts';

/** The leaf lifts, and its place is settled; when it comes down it strikes all who stand under it. */
function turnLeaf(m: Mage, kind: 0 | 1): void {
  m.picks = [m.aim.x, m.aim.z, m.yaw];
  sign('leaf', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, kind, [m.who]);
  for (const q of inDisc(m.by, m.aim.x, m.aim.z, PAGE.wide * 0.6)) slow(q.key, 0.7, 0.5);
}
const leafAt = ({ picks: [x, z, yaw] }: Mage): { x: number; z: number; yaw: number } => ({ x, z, yaw });
/** Top of peak `k` of the page at (x, z). */
export function peakTop({ x, z, yaw }: { x: number; z: number; yaw: number }, k: number): [number, number, number] {
  const [f, r, tall] = PEAKS[k];
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [px, pz] = [x + f * s - r * c, z + f * c + r * s];
  return [px, groundY(px, pz) + tall, pz];
}

Object.assign(MAGE_ACTS, {
  'S03A.Attack'(m) {
    const at = { x: m.x + Math.sin(m.yaw), z: m.z + Math.cos(m.yaw), yaw: m.yaw };
    sign('stroke', at.x, groundY(at.x, at.z), at.z, m.yaw, STROKE.far, [m.cast % 2 ? 1 : -1]);
    sweepOut(m, at, { far: STROKE.far, half: STROKE.ink, lasts: STROKE.lasts }, m.dmg * 0.9);
  },
  'S03A.Winter'(m, k) {
    if (k === 0) {
      turnLeaf(m, 0);
      return;
    }
    const at = leafAt(m);
    sign('slapped', at.x, groundY(at.x, at.z), at.z, at.yaw, 0);
    for (const key of onPage(m.by, at, PAGE.wide, PAGE.long, m.dmg * 2.2, { stun: 0.7 })) chill(key, 3);
    for (const wait of [0.8, 1.6, 2.4])
      fallsDue(wait, 'frostbite', m.by, m.cast, at.x, at.z, { yaw: at.yaw, dmg: m.dmg * 0.3 });
  },
  'S03A.Thunder'(m, k) {
    if (k === 0) {
      turnLeaf(m, 1);
      return;
    }
    const at = leafAt(m);
    sign('slapped', at.x, groundY(at.x, at.z), at.z, at.yaw, 1);
    onPage(m.by, at, PAGE.wide, PAGE.long, m.dmg * 1.2, { stun: 0.6 });
    for (const [i, wait] of PAGE.volleys.entries())
      fallsDue(wait, 'peakbolts', m.by, m.cast, at.x, at.z, { yaw: at.yaw, size: i, dmg: m.dmg * 0.75 });
  },
  'S03A.Ultimate'(m, k) {
    const at = { x: m.aim.x, z: m.aim.z, yaw: m.yaw };
    const force = [{ stun: 0.6 }, { stun: 1.5 }, { stun: 1.2, push: 2 }][k];
    const keys = onPage(m.by, at, GRIMOIRE.wide * 2, GRIMOIRE.long, m.dmg * [0.5, 1.5, 6.5][k], force);
    if (k === 1) for (const key of keys) chill(key, 3);
    sign(['opened', 'risen', 'shut'][k], at.x, groundY(at.x, at.z), at.z, at.yaw, GRIMOIRE.long);
  },
  'S03A.Arise'(m) {
    sign('bloom', m.x, groundY(m.x, m.z), m.z, m.yaw, 8);
    blast(m.by, m.x, m.z, 8, m.dmg * 1.2, { push: 3.5, stun: 0.6 });
  },
} satisfies typeof MAGE_ACTS);
Object.assign(DURING, {
  'S03A.Ultimate'(m, was) {
    if (was <= 0) sign('codex', m.aim.x, groundY(m.aim.x, m.aim.z), m.aim.z, m.yaw, GRIMOIRE.long, [m.who]);
  },
} satisfies typeof DURING);

Object.assign(DEEDS, {
  cut({ by, x, z, yaw, size, dmg, keys }) {
    rake(by, x, z, yaw, keys[0], keys[1], size, dmg);
  },
  frostbite({ by, x, z, yaw, dmg }) {
    for (const key of onPage(by, { x, z, yaw }, PAGE.wide, PAGE.long, dmg)) chill(key, 1.5);
  },
  peakbolts({ by, cast, x, z, yaw, size, dmg }) {
    const all = inDisc(by, x, z, PAGE.wide * 0.62).filter((q) => q.key > -1e9);
    all.sort((a, b) => Number(frosted(b.key)) - Number(frosted(a.key)));
    const path = Array.from({ length: Math.min(5, all.length) }, (_, k) => {
      const q = all[(k + size * 5) % all.length];
      hit(by, q.key, dmg);
      pair('conduct', by, q.key, dmg, cast);
      return [...peakTop({ x, z, yaw }, (k * 2 + size) % PEAKS.length), q.x, groundY(q.x, q.z) + q.y, q.z];
    }).flat();
    sign('peakbolts', x, groundY(x, z), z, yaw, size, path);
  },
} satisfies typeof DEEDS);
