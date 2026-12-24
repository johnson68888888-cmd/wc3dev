// What the master of all arts wears, richer than any of her court: a comet's tail on the witch's hat, a turning galaxy
// about the goddess, the fire of the eclipsed sun on the empress.
import { dice } from '../fx/dice.ts';
import { cinders, type Garb, tongues } from './garb-show.ts';
import type { Loom } from './loom.ts';
import { HUES, leafstorm, streamer } from './spells.ts';
import { type At, lagOf, motes, tail, type Worn } from './wake.ts';

const LAP = Math.PI * 2;
const windOf = (w: Worn, k: number, y: number): At => [-Math.sin(w.m.yaw) * k, y, -Math.cos(w.m.yaw) * k];
/** A point of a circle `r` metres round her, tipped so that it passes high behind and low before her. */
function orbit(w: Worn, turn: number, r: number, up: number, tip: number, lag: At): At {
  const [f, s] = [Math.cos(turn) * r, Math.sin(turn) * r];
  const p = w.m.spot(f, up - f * tip, s) as At;
  return [p[0] + lag[0], p[1] + lag[1], p[2] + lag[2]];
}
const stardust = (l: Loom, w: Worn, from: readonly At[], n: number, fall: number): void =>
  motes(w, from, n, 1.8, 83, ([x, y, z], u, d) => {
    const blink = 0.6 + 0.4 * Math.sin(w.now * 9 + d * 40);
    l.glint(
      [x, y + fall * u, z],
      0.18 + 0.26 * d,
      d > 0.4 ? HUES.star : HUES.arcane,
      2 * Math.sin(Math.PI * u) * blink * w.on,
    );
  });
const comet: Garb = (l, w) => {
  const { b, now, on, surge } = w;
  const [tip] = b.spots('tip');
  streamer(tail(w, 'hat', tip, 1.5, windOf(w, 1.25, -0.28), 0.2), 26, 0.24, HUES.star, 0.85 * on);
  streamer(tail(w, 'hat2', tip, 1.15, windOf(w, 1.3, -0.1), -0.26), 24, 0.13, HUES.arcane, 0.9 * on);
  l.glint(tip, 1.15 + 0.15 * Math.sin(now * 5), HUES.star, 1.3 * on);
  const head = b.haft('W01', 1.55);
  if (head) streamer(tail(w, 'staff', head, 0.55, windOf(w, 0.5, 0.3), 0.3), 10, 0.16, HUES.star, 0.8 * on);
  // three little comets keep running round her
  for (let k = 0; k < 3; k++) {
    const at = (age: number): At => {
      const turn = (now - age) * (1.5 + 0.2 * k) * (k === 1 ? -1 : 1) + (k * LAP) / 3;
      return orbit(w, turn, 1.35 + 0.22 * k, 1.5 + 0.75 * k, 0.32 - 0.3 * k, lagOf(w, age + 0.1));
    };
    const tint = k === 1 ? HUES.arcane : HUES.star;
    streamer((u) => at((1 - u) * 0.85), 20, 0.16, tint, 0.9 * on);
    l.glint(at(0), 0.95 * surge, tint, 1.7 * on);
  }
  stardust(l, w, [...b.spots('hem'), ...b.spots('braid'), tip], 52, -0.5);
};
/**
 * Two arms of stars wind outwards about her waist, a stream of them climbs round her, leaves of the codex follow it.
 */
const galaxy: Garb = (l, w) => {
  const { b, now, on, surge, m } = w;
  for (let k = 0; k < 110; k++) {
    const u = (k >> 1) / 55;
    const turn = u * 4.4 + (k % 2) * Math.PI - now * (0.62 - 0.3 * u) + (dice(k, 701) - 0.5) * 0.5;
    const r = 0.75 + 1.75 * u + (dice(k, 702) - 0.5) * 0.25;
    const p = orbit(w, turn, r, 2.35 + (dice(k, 703) - 0.5) * 0.35, 0.3, lagOf(w, 0.1 + 0.35 * u));
    const blink = 0.65 + 0.35 * Math.sin(now * (3 + 4 * dice(k, 704)) + k);
    const tint = k % 5 === 0 ? HUES.star : k % 3 === 0 ? HUES.frost : HUES.arcane;
    l.glint(p, (0.32 + 0.62 * dice(k, 705) ** 2) * (0.7 + 0.3 * surge), tint, 1.7 * blink * on);
  }
  // a stream of them climbs round her from the hem to the crown
  for (let k = 0; k < 44; k++) {
    const u = (k / 44 + now * 0.16) % 1;
    const turn = u * 7.5 + (k % 2) * Math.PI + now * 0.5;
    const p = orbit(w, turn, 1.45 - 0.75 * u + 0.12 * (dice(k, 706) - 0.5), 0.35 + 5 * u, 0.1, lagOf(w, 0.4 * (1 - u)));
    const even = Math.min(1, 7 * u, 5 * (1 - u));
    l.glint(p, 0.3 + 0.3 * dice(k, 707), k % 4 ? HUES.frost : HUES.pale, 1.5 * even * on);
  }
  // below her sleeves and outside her skirts
  leafstorm(l, m.spot(0, 0.3, 0), 12, 2.9, 1.9, now, 0.3 * on, 0.9 * surge, m.who);
  for (const [k, p] of b.spots('hair').entries())
    streamer(tail(w, `h${k}`, p, 0.8, windOf(w, 0.8, 0.12), 0.35), 9, 0.07, k % 2 ? HUES.arcane : HUES.frost, 0.7 * on);
  for (const p of b.spots('crown')) l.glint(p, 0.42, HUES.star, 0.9 * on);
  stardust(l, w, [...b.spots('hem'), ...b.spots('hair')], 40, 0.8);
};
/**
 * Dark gold fire runs up her cape, her sides and her hem, and off the points of her crown.
 */
const corona: Garb = (l, w) => {
  const { b, on, surge } = w;
  const [cape, hem, side] = [b.spots('cape'), b.spots('hem'), b.spots('side')];
  tongues(l, w, cape, 1.05, 1, 0.8);
  tongues(l, w, side, 1, 1, 0.3);
  tongues(l, w, hem, 0.8, 1, 0.45);
  tongues(l, w, b.spots('crown'), 0.42, 1, 0.12);
  tongues(l, w, b.spots('shoulder'), 0.75, 1, 0.35);
  cinders(l, w, [...cape, ...hem, ...side], 46, 2.6);
  for (const p of b.spots('crown')) l.glint(p, 0.5, HUES.sun, 0.8 * on * surge);
};
export const LORD_GARB = { F1: comet, S03A: galaxy, S07: corona } as const;
