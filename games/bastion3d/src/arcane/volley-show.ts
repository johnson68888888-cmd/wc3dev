// After the black sun: its cards stand round the crater, and two by two, the blade last, let go of what is on them.
import { ART, WRECK } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { rends, rubble } from './debris.ts';
import { CUTWISE } from './grand/cuts.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
  VIOLET_BOLT,
} from './spells.ts';

type S = Parameters<SignShow>[1];
/** What wheeled about it is driven into the ground outside the lanes. */
export function sunWreck(l: Loom, s: S, a: number): void {
  if (a > 3.4) return;
  for (const [k, card] of WRECK.entries()) {
    const u = span(a, 0.02, 0.2);
    // it gathers light, and once it has let go of it there is nothing left of it
    const gone = span(a, card.at, card.at + 0.4);
    if (gone >= 1) continue;
    const spot = castAhead(s, card.f, card.r);
    const p = partWay([s.x, s.y + 2.5, s.z], ground(...spot, 1.9), u);
    p[1] += Math.sin(Math.PI * u) * 3 + 0.5 * easedTo(a, card.at - 0.25, card.at);
    const inward = Math.atan2(s.x - spot[0], s.z - spot[1]);
    const heat = 0.5 + 2 * flash(a, 0.6) + 2.2 * easedTo(a, card.at - 0.6, card.at);
    l.grand.deck.put(
      p,
      inward + (1 - u) * 9,
      -0.25 * (1 - easedTo(a, 0.6, card.at)),
      0.3 * (dice(k, 1142) - 0.5),
      5.2,
      [card.art, heat, gone, k],
    );
  }
}

/** Seconds a card's power is on its way. */
const FLIGHT = 0.1;
/** The blade: it flies as one crescent and opens crosswise where it strikes. */
function blade(l: Loom, s: S, a: number, head: readonly number[]): void {
  if (a < FLIGHT) l.grand.cuts.put(head, s.yaw, 0, 0.5, 4.4, [CUTWISE.silver, 1, s.seed, a]);
  const b = a - FLIGHT;
  if (b < 0 || b > 0.45) return;
  for (const tip of [-1, 1])
    l.grand.cuts.put([s.x, s.y + 1.7, s.z], s.yaw, 0, tip * 0.75, 6 * (s.path[3] ?? 1), [
      CUTWISE.silver,
      easedTo(b, 0, 0.04) * (1 - easedTo(b, 0.14, 0.4)),
      s.seed + tip,
      b,
    ]);
}
/** The bird: a jet of fire, and a wave of it where it goes in. */
function blaze(l: Loom, s: S, a: number, from: readonly number[], head: readonly number[]): void {
  streamer((u) => partWay(from, head, u), 10, 1.1, HUES.fire, 1 - span(a, 0.1, 0.32));
  const b = a - FLIGHT;
  if (b < 0 || b > 1.1) return;
  const own = { x: s.x, z: s.z, yaw: 0, run: 0, rise: 0.12, hang: 0.16, fall: 0.5 };
  const r = 1 + 1.9 * easedTo(b, 0, 0.5);
  l.eclipse.fire.curtain({ ...own, rx: r, rz: r, high: 3.6, out: 1.9, age: b, seed: s.seed });
  l.eclipse.fire.curtain({ ...own, rx: 0.7, rz: 0.7, high: 5.4, out: 1, age: b - 0.04, seed: s.seed + 2 });
}
/** A card's power runs from `path` to where it strikes. `size`: the picture it had. */
const cardshot: SignShow = (l, s, a) => {
  if (a > 1.5) return;
  const to = [s.x, s.y + 1.3, s.z];
  const head = partWay(s.path, to, span(a, 0, FLIGHT));
  const tint = s.size === ART.flame ? HUES.fire : s.size === ART.sword ? HUES.pale : HUES.thunder;
  starburst(l, s.path, 12, 8, 0.5, tint, a, s.seed + 3, 0.5, 4);
  if (s.size === ART.sword) blade(l, s, a, head);
  else if (s.size === ART.flame) blaze(l, s, a, s.path, head);
  else if (a < 0.36) {
    voltArc([s.path[0], s.path[1], s.path[2]], [s.x, s.y + 0.4, s.z], l.time, s.seed, 2.6, 1 - a / 0.36, VIOLET_BOLT);
    voltArc([s.x + 1, s.y + 13, s.z], [s.x, s.y, s.z], l.time, s.seed + 9, 2, 1 - a / 0.36, VIOLET_BOLT);
  }
  const b = a - FLIGHT;
  jar(b, 0.05, 0.16);
  l.storm.glow(to[0], to[1], to[2], 4, tint, 0.8 * flash(b, 0.2));
  starburst(l, to, 24, 14, 0.55, tint, b, s.seed, 0.6, 9);
  if (b < 0) return;
  rubble(l, s, 9, 8, 0.4, b, 0.2);
  rends(l, s, 5, 3.4, s.size === ART.flame ? HUES.coal : HUES.gloom, b, 1.2);
  dustWave(l, s.x, s.z, 3.6, 7, b, s.seed, 0.7);
};
export const VOLLEY_SIGNS: Readonly<Record<string, SignShow>> = { cardshot };
