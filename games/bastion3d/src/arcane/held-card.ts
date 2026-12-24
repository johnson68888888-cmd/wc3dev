// The card between the witch's fingers: before it is dealt, laid or tossed, and the last one, caught as it comes back.
import { ART, FIVE } from '../data/arcane-lord.ts';
import { groundY } from '../world/heights.ts';
import { nextCard, standOf } from './acts-witch.ts';
import type { Loom } from './loom.ts';
import type { Mage } from './mage.ts';
import type { MageBody } from './mage-view.ts';
import { easedTo, facing, HUES, partWay, span, streamer } from './spells.ts';

/** From when until when she holds cards in each move, how many, and which. */
const HOLDS: Readonly<Record<string, readonly [from: number, until: number, many: number, art: number]>> = {
  Attack: [0.06, 0.36, 1, -1],
  Lay: [0.08, 0.45, 3, ART.lock],
  Summon: [0.08, 0.3, 1, ART.beast],
  Ultimate: [0.08, 0.3, 5, 0],
};
const SIZE = 0.72;
export function drawHeld(l: Loom, m: Mage, b: MageBody, t: number): void {
  if (m.id !== 'F1' || m.down) return;
  const hand = b.at('HandL', 0.3);
  if (m.clip === 'Ultimate' && t > FIVE.caught - 0.42) back(l, m, hand, t);
  else drawn(l, m, hand, t);
}
/** Those she has drawn, fanned between her fingers. */
function drawn(l: Loom, m: Mage, p: readonly number[], t: number): void {
  const [from, until, many, art] = HOLDS[m.clip] ?? [9, 9, 0, 0];
  if (t < from || t >= until) return;
  const u = easedTo(t, from, from + 0.1);
  for (let k = 0; k < many; k++) {
    const off = (k - (many - 1) / 2) * 0.24;
    const own = m.clip === 'Ultimate' ? k : art;
    l.grand.deck.put(
      [p[0], p[1] + 0.12 - Math.abs(off) * 0.12, p[2]],
      facing(m.yaw, p[0], p[2]) + 0.25,
      -0.1,
      off * -1.1 * u,
      SIZE * u,
      [own < 0 ? nextCard(m) : own, 0.4 + u, 0, k],
    );
  }
}
/** The beast is a card again: it comes back to her in one long curve and stops between two fingers. */
function back(l: Loom, m: Mage, hand: readonly number[], t: number): void {
  const { x, z } = standOf(m);
  const from = [x, groundY(x, z) + 5, z];
  const at = (u: number): number[] => {
    const p = partWay(from, hand, u);
    return [p[0], p[1] + Math.sin(Math.PI * u) * 2.4, p[2]];
  };
  const u = easedTo(t, FIVE.caught - 0.42, FIVE.caught);
  const p = at(u);
  const gone = span(t, FIVE.caught + 0.42, FIVE.caught + 0.68);
  l.grand.deck.put(p, facing(m.yaw, p[0], p[2]) + (1 - u) * 14, -0.1, 0.12, 1.6 - 0.88 * u, [
    ART.beast,
    0.5 + 1.2 * (1 - gone),
    gone,
    1,
  ]);
  if (u < 1) streamer((k) => at(Math.max(0, u - 0.5 * (1 - k))), 14, 0.4, HUES.arcane, 0.9);
  if (u >= 1) l.glint(p, 2.2 * (1 - span(t, FIVE.caught, FIVE.caught + 0.3)), HUES.pale, 1.6);
}
