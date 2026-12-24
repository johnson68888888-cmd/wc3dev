// What the witch and the goddess put into the empress's own moves: cards that open where her disc has passed, chains
// from the rim of her well, a frozen breath under hanging cards, and a crown of cards and leaves about the black sun.
import { BLACK_SUN, DARKWELL, MOMENT, SUNDISC } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import { discPages } from './folio-show.ts';
import { CUTWISE } from './grand/cuts.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  easedTo,
  flash,
  ground,
  HUES,
  iceburst,
  partWay,
  type SignShow,
  span,
  starburst,
  VIOLET_BOLT,
} from './spells.ts';
import { cardChain } from './trap-show.ts';

type S = Parameters<SignShow>[1];
const ROUND = Math.PI * 2;
/** Whether something `across` metres off the middle would stand in the light, or within `spare` of it. */
export const inLight = (across: number, spare = 0): boolean =>
  Math.abs(Math.abs(across) - BLACK_SUN.lane) < BLACK_SUN.half + spare;

/** Cards stand up in two rows as the disc goes out; on its way home each pair is cut open, right across the line. */
const suncards: SignShow = (l, s, a) => {
  if (a > 1.3) return;
  const pairs = 5;
  for (let k = 0; k < pairs; k++) {
    const f = ((k + 0.8) / pairs) * s.size;
    const [out, home] = [(f / s.size) * SUNDISC.turn, SUNDISC.home - (f / s.size) * (SUNDISC.home - SUNDISC.turn)];
    const up = 1 - (1 - span(a, out, out + 0.12)) ** 3;
    if (up <= 0) continue;
    const gone = span(a, home, home + 0.34);
    for (const side of [-1, 1]) {
      const [x, z] = castAhead(s, f, side * SUNDISC.reap * 0.72);
      const p = ground(x, z, 1.65 * up);
      const heat = 0.5 + 1.6 * flash(a - out, 0.25) + 1.8 * flash(a - home, 0.2);
      if (gone < 1) l.grand.deck.put(p, s.yaw + side * (0.5 + 5 * (1 - up)), 0, 0, 3 * up, [k % 3, heat, gone, k]);
    }
    const b = a - home;
    if (b < 0 || b > 0.4) continue;
    const mid = ground(...castAhead(s, f, 0), 1.5);
    for (const tip of [-1, 1])
      l.grand.cuts.put(mid, s.yaw, 0, tip * 0.3, SUNDISC.reap * 1.3, [
        CUTWISE.silver,
        easedTo(b, 0, 0.05) * (1 - easedTo(b, 0.12, 0.36)),
        s.seed + k * 2 + tip,
        b,
      ]);
    starburst(l, mid, 14, 13, 0.5, HUES.arcane, b, s.seed + k, 0.5, 6);
  }
};
/** Pages open behind the disc and ice stands up out of them; all of it bursts as it comes home. */
const sunice: SignShow = (l, s, a) => {
  if (a > 1.8) return;
  discPages(l, s, a);
  for (let k = 0; k < 30; k++) {
    const [d1, d2] = [dice(k + s.seed, 1101), dice(k + s.seed, 1102)];
    const f = ((k + d1) / 30) * s.size;
    const [out, home] = [(f / s.size) * SUNDISC.turn, SUNDISC.home - (f / s.size) * (SUNDISC.home - SUNDISC.turn)];
    const up = easedTo(a, out, out + 0.09) * (1 - span(a, home, home + 0.06));
    const r = (k % 2 ? 1 : -1) * (0.9 + (SUNDISC.reap - 1.2) * d2);
    const [x, z] = castAhead(s, f, r);
    if (up > 0) {
      const way = [-Math.cos(s.yaw) * r * 0.16, 1, Math.sin(s.yaw) * r * 0.16];
      l.ice.put(k % 3 ? 'spire' : 'crag', ground(x, z, -0.1), way, d1 * 9, (1.8 + 2.4 * d2) * up, 1 + d1, 0.8, 0);
    }
    if (k % 5 === 0) {
      l.rime(x, z, 3.4, easedTo(a, out, out + 0.2), easedTo(a, 0.9, 1.7), s.seed + k);
      iceburst(l, ground(x, z, 0.8), 9, 10, 0.55, a - home, s.seed + k, 1);
    }
  }
};
/** Six great cards round the rim, a chain from each to the heart; at the last they are dragged in themselves. */
export function wellCards(l: Loom, s: S, a: number): void {
  const heart = [s.x, s.y + 1.6, s.z];
  const down = 1 - (1 - span(a, 0, 0.13)) ** 3;
  const taken = span(a, 0.22, 0.42) ** 2;
  if (taken >= 1) return;
  for (let k = 0; k < DARKWELL.cards; k++) {
    const turn = s.yaw + ((k + 0.5) / DARKWELL.cards) * ROUND + a * 0.35;
    const rim = DARKWELL.r * 0.84;
    const [x, z] = [s.x + Math.sin(turn) * rim, s.z + Math.cos(turn) * rim];
    const p = partWay(ground(x, z, 2.5 + 6 * (1 - down)), heart, taken);
    l.grand.deck.put(p, turn + Math.PI + taken * 7, 0.12 * down, 0, 4.4 * down * (1 - 0.75 * taken), [
      3,
      0.5 + 1.8 * easedTo(a, 0.1, 0.4),
      taken * 0.5,
      k,
    ]);
    const out = 1 - (1 - span(a, 0.07, 0.2)) ** 2;
    if (out > 0) cardChain(l, p, heart, out, 0.25 + 0.5 * easedTo(a, 0.2, 0.5));
  }
}
/** It falls in, and the cold that was in it stands out of the ground all round. */
export function wellIce(l: Loom, s: S, a: number): void {
  if (a > 2.2) return;
  for (let k = 0; k < 28; k++) {
    const [d1, d2] = [dice(k + s.seed, 1111), dice(k + s.seed, 1112)];
    const turn = (k / 28) * ROUND * 3 + d1 * 0.5;
    const r = s.size * (0.22 + (0.7 * k) / 28);
    const wait = 0.02 + r * 0.013;
    const up = easedTo(a, wait, wait + 0.08) * (1 - easedTo(a, 1.3 + 0.3 * d2, 1.7 + 0.4 * d2));
    if (up <= 0) continue;
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const p = ground(s.x + dx * r, s.z + dz * r, -0.15);
    const tall = (2 + 3 * d2) * (0.6 + (0.6 * r) / s.size) * up;
    l.ice.put(
      k % 3 ? 'spire' : 'crag',
      p,
      [dx * 0.65, 1, dz * 0.65],
      d1 * 9,
      tall,
      1.1 + d1,
      0.4 + 2 * flash(a - wait, 0.4),
      0,
    );
    if (k % 7 === 0) l.rime(p[0], p[2], 4, easedTo(a, 0, 0.2), easedTo(a, 1.3, 2.1), s.seed + k);
  }
  iceburst(l, [s.x, s.y + 1, s.z], 40, 15, 0.7, a, s.seed, 1.5);
}
/** Where the card `k` hangs over them. */
function hanging(s: S, k: number): { p: [number, number, number]; turn: number } {
  const turn = s.yaw + ((k + 0.5) / MOMENT.cards) * ROUND;
  const r = s.size * 0.86;
  return { p: ground(s.x + Math.sin(turn) * r, s.z + Math.cos(turn) * r, 6.6 + (k % 2)), turn };
}
/** Time stands: frost runs over the ground and up out of it, and one card after the other looks down on them. */
export function heldBreath(l: Loom, s: S, a: number, left: number): void {
  const { snap } = MOMENT;
  const melt = easedTo(a, snap, snap + 0.6);
  for (let k = 0; k < 9; k++) {
    const r = k ? s.size * 0.62 : 0;
    const [x, z] = [s.x + Math.cos(k * 0.785) * r, s.z + Math.sin(k * 0.785) * r];
    l.rime(x, z, 5, easedTo(a, 0.03 + 0.02 * k, 0.4 + 0.02 * k), Math.max(melt, 1 - left), s.seed + k);
  }
  if (a > snap) return;
  for (let k = 0; k < 34; k++) {
    const [d1, d2] = [dice(k + s.seed, 1121), dice(k + s.seed, 1122)];
    const r = s.size * Math.sqrt((k + 0.5) / 34);
    const [x, z] = [s.x + Math.cos(k * 2.4) * r, s.z + Math.sin(k * 2.4) * r];
    const up = easedTo(a, 0.1 + 0.03 * r, 0.22 + 0.03 * r) * left;
    l.ice.put('spire', ground(x, z, -0.1), [d1 - 0.5, 1.4, d2 - 0.5], d1 * 9, (0.8 + 1.6 * d2) * up, 0.9, 0.7, 0);
  }
  for (let k = 0; k < MOMENT.cards; k++) {
    const { p, turn } = hanging(s, k);
    const u = easedTo(a, 0.08 + k * 0.045, 0.24 + k * 0.045) * left;
    if (u <= 0) continue;
    const heat = 0.4 + 1.6 * flash(a - 0.2 - k * 0.045, 0.25) + 1.2 * easedTo(a, snap - 0.35, snap);
    l.grand.deck.put(p, turn + Math.PI + (1 - u) * 6, 0.75, 0, 3 * u, [k % 3, heat, 0, k]);
  }
}
/** Her fingers snap: every card lets its lightning go, all at once, and the frost goes to pieces. */
export function letGo(l: Loom, s: S, a: number): void {
  iceburst(l, [s.x, s.y + 0.6, s.z], 60, 20, 0.7, a, s.seed, 1.5);
  if (a > 0.55) return;
  for (let k = 0; k < MOMENT.cards; k++) {
    const { p, turn } = hanging(s, k);
    l.grand.deck.put(p, turn + Math.PI, 0.75, 0, 3 + a, [k % 3, 2.6, span(a, 0.05, 0.5), k]);
    const r = s.size * (k % 2 ? 0.3 : 0.55);
    const to = ground(s.x + Math.sin(turn + 0.4) * r, s.z + Math.cos(turn + 0.4) * r);
    if (a < 0.34) voltArc(p, to, l.time, s.seed + k * 7, 1.9, 1 - a / 0.34, VIOLET_BOLT);
    starburst(l, to, 8, 11, 0.5, HUES.thunder, a, s.seed + k, 0.5, 9);
  }
}
/** Cards and leaves wheel about the black sun, two rings against each other; they stop as she does and fall with it. */
export function sunCrown(l: Loom, s: S, a: number, h: number, left: number): void {
  const { snap, land, r } = BLACK_SUN;
  const on = easedTo(a, 0.45, 1.3) * left;
  if (on <= 0 || a > land) return;
  const t = Math.min(a, snap);
  const drop = span(a, snap + 0.1, land);
  const y = groundY(s.x, s.z) + h;
  const turned = t * 0.8 + 1.6 * easedTo(t, 0.9, snap) ** 2;
  const out = r * 0.46 * (0.4 + 0.6 * on) * (1 - 0.3 * drop);
  for (let k = 0; k < 12; k++) {
    const turn = (k / 12) * ROUND + turned;
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    l.grand.deck.put([s.x + n * out, y + c * 1.5, s.z + c * out], turn, 0, 0, 3.4 * on, [
      k % 5,
      0.5 + 1.1 * easedTo(a, 1, snap),
      0,
      k,
    ]);
  }
  for (let k = 0; k < 44; k++) {
    const turn = (k / 44) * ROUND - turned * 1.3;
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    const wide = out * (1.3 + 0.12 * dice(k, 1131));
    l.pages.put([s.x + n * wide, y - n * 2.2, s.z + c * wide], turn, 0.3, dice(k, 1132) - 0.5, 1.6 * on, 1.1);
  }
}
/** What wheeled about it is driven into the ground outside the lanes, and ice breaks out between. */
export function sunWreck(l: Loom, s: S, a: number): void {
  if (a > 3.4) return;
  for (let k = 0; k < 14; k++) {
    const turn = ((k + 0.5) / 14) * ROUND;
    const far = BLACK_SUN.r * (0.6 + 0.24 * dice(k + s.seed, 1141));
    const [f, r] = [Math.cos(turn) * far, Math.sin(turn) * far];
    if (inLight(r, 1.3)) continue;
    const u = span(a, 0.02, 0.2);
    const gone = span(a, 1.2 + 0.05 * k, 1.9 + 0.05 * k);
    if (gone >= 1) continue;
    const p = partWay([s.x, s.y + 2.5, s.z], ground(...castAhead(s, f, r), 1.9), u);
    p[1] += Math.sin(Math.PI * u) * 3;
    l.grand.deck.put(p, s.yaw - turn + (1 - u) * 9, -0.25, 0.3 * (dice(k, 1142) - 0.5), 5.2, [
      k % 5,
      0.5 + 2 * flash(a, 0.6),
      gone,
      k,
    ]);
  }
  for (let k = 0; k < 40; k++) {
    const [d1, d2] = [dice(k + s.seed, 1143), dice(k + s.seed, 1144)];
    const far = BLACK_SUN.r * (0.36 + (0.6 * k) / 40);
    const [f, r] = [Math.cos(k * 2.4) * far, Math.sin(k * 2.4) * far];
    if (inLight(r, 0.9)) continue;
    const wait = 0.03 + far * 0.012;
    const up = easedTo(a, wait, wait + 0.1) * (1 - easedTo(a, 2.2 + d1 * 0.4, 2.8 + d1 * 0.5));
    if (up <= 0) continue;
    const [x, z] = castAhead(s, f, r);
    const way = [(x - s.x) / far, 1.3, (z - s.z) / far];
    l.ice.put(
      k % 3 ? 'spire' : 'crag',
      ground(x, z, -0.2),
      way,
      d1 * 9,
      (2 + 3.4 * d2) * up,
      1.3 + d1,
      0.35 + 2 * flash(a - wait, 0.5),
      0,
    );
  }
  iceburst(l, [s.x, s.y + 1.5, s.z], 50, 21, 0.8, a, s.seed, 1.7);
}
export const FUSION_SIGNS: Readonly<Record<string, SignShow>> = { suncards, sunice };
