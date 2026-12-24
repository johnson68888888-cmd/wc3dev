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
import { discTides } from './tide-show.ts';
import { cardChain } from './trap-show.ts';

type S = Parameters<SignShow>[1];
const ROUND = Math.PI * 2;
/** Whether something `across` metres off the middle would stand in the light, or within `spare` of it. */
export const inLight = (across: number, spare = 0): boolean =>
  Math.abs(Math.abs(across) - BLACK_SUN.lane) < BLACK_SUN.half + spare;

/** Cards stand up in two rows as the disc goes out; on its way home each pair is cut open, right across the line. */
const suncards: SignShow = (l, s, a) => {
  if (a > 1.9) return;
  discTides(l, s, a, false);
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
/** Pages open behind the disc and frost rolls out from under them; the fire that comes home with it takes it all. */
const sunice: SignShow = (l, s, a) => {
  if (a > 1.9) return;
  discPages(l, s, a);
  discTides(l, s, a, true);
  for (let k = 0; k < 6; k++) {
    const f = ((k + 0.5) / 6) * s.size;
    const [out, home] = [(f / s.size) * SUNDISC.turn, SUNDISC.home - (f / s.size) * (SUNDISC.home - SUNDISC.turn)];
    const [x, z] = castAhead(s, f, 0);
    l.rime(x, z, 4, easedTo(a, out, out + 0.25), easedTo(a, home, home + 0.7), s.seed + k);
    starburst(l, ground(x, z, 0.8), 6, 9, 0.5, HUES.frost, a - home, s.seed + k, 0.5, 5);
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
/** Where the card `k` hangs over them. */
function hanging(s: S, k: number): { p: [number, number, number]; turn: number } {
  const turn = s.yaw + ((k + 0.5) / MOMENT.cards) * ROUND;
  const r = s.size * 0.86;
  return { p: ground(s.x + Math.sin(turn) * r, s.z + Math.cos(turn) * r, 6.6 + (k % 2)), turn };
}
/** Time stands: frost runs over the ground, and one card after the other looks down on them. */
export function heldBreath(l: Loom, s: S, a: number, left: number): void {
  const { snap } = MOMENT;
  const melt = easedTo(a, snap, snap + 0.3);
  for (let k = 0; k < 9; k++) {
    const r = k ? s.size * 0.62 : 0;
    const [x, z] = [s.x + Math.cos(k * 0.785) * r, s.z + Math.sin(k * 0.785) * r];
    l.rime(x, z, 5, easedTo(a, 0.03 + 0.02 * k, 0.4 + 0.02 * k), Math.max(melt, 1 - left), s.seed + k);
  }
  if (a > snap) return;
  for (let k = 0; k < MOMENT.cards; k++) {
    const { p, turn } = hanging(s, k);
    const u = easedTo(a, 0.08 + k * 0.08, 0.24 + k * 0.08) * left;
    if (u <= 0) continue;
    const heat = 0.4 + 1.6 * flash(a - 0.2 - k * 0.08, 0.25) + 1.2 * easedTo(a, snap - 0.35, snap);
    l.grand.deck.put(p, turn + Math.PI + (1 - u) * 6, 0.75, 0, 3 * u, [k % 3, heat, 0, k]);
  }
}
/** Her fingers snap: every card lets its lightning go, all at once, and the frost goes to pieces. */
export function letGo(l: Loom, s: S, a: number): void {
  iceburst(l, [s.x, s.y + 0.6, s.z], 24, 16, 0.7, a, s.seed, 1.5);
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
  const { snap, drops, land, r } = BLACK_SUN;
  const on = easedTo(a, 0.45, 1.3) * left;
  if (on <= 0 || a > land) return;
  const t = Math.min(a, snap);
  const drop = span(a, drops, land);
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
export const FUSION_SIGNS: Readonly<Record<string, SignShow>> = { suncards, sunice };
