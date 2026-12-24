// The dealt cards: each flies, turns over before a foe's face, and what is painted on it breaks out.
import { DEAL } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { rends, rubble } from './debris.ts';
import { CUTWISE } from './grand/cuts.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  dustWave,
  easedTo,
  facing,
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
const HUE = [HUES.pale, HUES.fire, HUES.thunder] as const;
/** Height a dealt card stands at when it is open. */
const TALL = 3.3;
const dealt: SignShow = (l, s, a) => {
  if (a > 1) return;
  const tint = HUE[s.size] ?? HUES.arcane;
  const to = [s.x, s.y + TALL * 0.56, s.z];
  const at = (u: number): number[] => {
    const p = partWay(s.path, to, u);
    return [p[0], p[1] + Math.sin(Math.PI * u) * 0.7, p[2]];
  };
  const u = easedTo(a, 0, 0.17);
  const open = easedTo(a, 0.14, DEAL.flip - 0.03);
  const gone = span(a, DEAL.flip + 0.24, DEAL.flip + 0.56);
  const p = at(u);
  const front = facing(s.yaw, s.x, s.z);
  const roll = (1 - open) * -9 * (1 - u);
  l.grand.deck.put(p, front + Math.PI * 3 * (1 - open), 0, roll, 0.7 + (TALL - 0.7) * open, [
    s.size,
    0.25 + 1.6 * flash(a - DEAL.flip + 0.1, 0.42) + 0.4 * open,
    gone,
    s.seed,
  ]);
  if (u < 1) streamer((k) => at(Math.max(0, u - 0.7 * (1 - k))), 12, 0.34, HUES.arcane, 0.9);
  l.glint(p, 3.4, tint, 1.2 * flash(a - DEAL.flip + 0.06, 0.25));
  if (gone > 0) starburst(l, p, 16, 5, 0.45, tint, a - DEAL.flip - 0.24, s.seed, 0.6, 3);
};
/** A sword as long as a house swings once across the whole front. */
const cardblade: SignShow = (l, s, a) => {
  if (a > 1.6) return;
  jar(a - 0.06, 0.05, 0.22);
  const swing = 1 - (1 - span(a, 0, 0.2)) ** 2;
  const turn = s.yaw - 1.5 + 3 * swing;
  const left = 1 - easedTo(a, 0.2, 0.42);
  const long = s.size + 1.2;
  if (left > 0) {
    const way = [Math.sin(turn), 0.1, Math.cos(turn)];
    const mid = long * 0.5 * (0.6 + 0.4 * easedTo(a, 0, 0.07)) + 0.4;
    const p = [s.x + way[0] * mid, s.y + 1.5 + way[1] * mid, s.z + way[2] * mid];
    l.storm.relics.verdict.put(
      p,
      way.map((v) => -v),
      0,
      long * (0.4 + 0.6 * left),
      long * left,
      2.6,
    );
  }
  for (let k = 0; k < 3; k++) {
    const on = easedTo(a, 0.03 + k * 0.025, 0.1 + k * 0.03) * (1 - easedTo(a, 0.2 + k * 0.03, 0.46));
    const [x, z] = castAhead(s, s.size * 0.42 + a * 3 - k * 0.5, 0);
    l.grand.cuts.put([x, s.y + 1.35 + k * 0.12, z], s.yaw, 0, 0.06 - k * 0.05, s.size * (0.98 - k * 0.1), [
      CUTWISE.silver,
      on * (1 - k * 0.3),
      s.seed + k,
      a,
    ]);
  }
  gouge(l, s, a, s.size * 0.86);
  for (let k = 0; k < 12; k++) {
    const w = (k / 11 - 0.5) * 2.3;
    const [x, z] = castAhead({ ...s, yaw: s.yaw + w }, s.size * 0.86, 0);
    if (k % 3 === 0) rubble(l, { ...s, x, z, seed: s.seed + k }, 3, 5, 0.3, a - 0.03 - 0.012 * k, 0);
    l.storm.dust(x, s.y + 0.4 + a, z, 1.7, s.seed + k, a / 0.9 - k * 0.012, [0.46, 0.44, 0.5]);
  }
};
/** The furrow a round cut leaves. */
function gouge(l: Loom, s: S, a: number, r: number): void {
  const n = 7;
  const at = (k: number): [number, number] => castAhead({ ...s, yaw: s.yaw + (k / n - 0.5) * 2.4 }, r, 0);
  for (let k = 0; k < n; k++)
    if (a > 0.03 + k * 0.014) l.crack(at(k), at(k + 1), 1.2, HUES.gloom, 1 - easedTo(a, 0.5, 1.6), s.seed + k);
}
/** The bird leaves the card as one long wave of fire. */
const cardflame: SignShow = (l, s, a) => {
  if (a > 1.3) return;
  jar(a, 0.04, 0.3);
  const head = s.size * (1 - (1 - span(a, 0, 0.32)) ** 2);
  for (let k = 0; k < 30; k++) {
    const [d1, d2] = [dice(k + s.seed, 811), dice(k + s.seed, 812)];
    const f = ((k + d1) / 30) * s.size;
    const since = a - (f / s.size) * 0.26;
    if (since < 0 || f > head) continue;
    const u = since / (0.55 + 0.3 * d2);
    if (u >= 1) continue;
    const wide = (d2 - 0.5) * 2 * DEAL.half * (0.35 + (0.65 * f) / s.size);
    const [x, z] = castAhead(s, f, wide);
    const h = (2.2 + 2.6 * d1) * Math.sin(Math.PI * u ** 0.45);
    l.storm.fire.flame(x, ground(x, z)[1], z, h, 1.25 + 0.5 * d2, s.seed + k, 1);
  }
  if (a < 0.36) bird(l, s, a, head);
  l.storm.fire.field.ring(...castAhead(s, head * 0.6, 0), 0, 2.2, 0.35, 0.1);
};
/** Its wings: two sheets of flame that beat once as it goes. */
function bird(l: Loom, s: S, a: number, head: number): void {
  const beat = 0.75 - 1.5 * span(a, 0.02, 0.3);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++)
      streamer(
        (u) => {
          const out = (1 - u) * (3.5 - row * 0.7);
          const [x, z] = castAhead(s, head + 0.8 - out * 0.55 - row * 0.45, side * out);
          return [x, s.y + 1.9 + out * beat * 0.55 + Math.sin(out * 1.3) * 0.25, z];
        },
        12,
        0.85 - row * 0.18,
        row ? HUES.fire : [2.2, 1.1, 0.3],
        1 - span(a, 0.24, 0.36),
      );
  }
  const [x, z] = castAhead(s, head + 1, 0);
  l.storm.glow(x, s.y + 1.9, z, 3.4, HUES.fire, 0.9);
}
const cardbolt: SignShow = (l, s, a) => {
  if (a > 0.7) return;
  jar(a, 0.035, 0.2);
  const n = s.path.length / 3;
  const at = (k: number): [number, number, number] => [s.path[k * 3], s.path[k * 3 + 1], s.path[k * 3 + 2]];
  for (let k = 1; k < n; k++) {
    const since = a - (k - 1) * 0.07;
    if (since < 0) break;
    const on = 1 - since / 0.4;
    voltArc(at(k - 1), at(k), l.time, s.seed + k * 9, k === 1 ? 2 : 1.3, on, VIOLET_BOLT);
    l.glint(at(k), 5 * (1 - since), HUES.pale, 1.6 * flash(since, 0.35));
    starburst(l, at(k), 14, 9, 0.5, HUES.thunder, since, s.seed + k, 0.5, 9);
    if (k === 1) {
      const p = at(1);
      if (since < 0.2) voltArc([p[0] + 1.5, p[1] + 15, p[2] - 1], p, l.time, s.seed, 2.6, 1 - since / 0.2, VIOLET_BOLT);
      rends(l, { ...s, x: p[0], z: p[2] }, 5, 3, HUES.thunder, since, 0.6);
      dustWave(l, p[0], p[2], 3, 6, since, s.seed, 0.6);
    }
  }
};
export const CARD_SIGNS: Readonly<Record<string, SignShow>> = { dealt, cardblade, cardflame, cardbolt };
