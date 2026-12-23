// The fallen emperor's sounds: plates of glass that ring, crack and come down, wings, and the air parted by steel.
import { addNoise, addSweep, scatter } from '@wc3dev/sfx';
import { Mix, RATE } from './cast-mix.ts';

/** Splinters: many short high tones, thickest at the start. */
const chime = (m: Mix, salt: number, n: number, at: number, span: number, hz: number, amp: number): Mix =>
  m.wide(salt, (d, rnd) =>
    scatter(n, at, span, 2, rnd, (t) => {
      const f = hz * (0.6 + 1.9 * rnd());
      const a = amp * (0.25 + rnd() ** 2);
      addSweep(d, RATE, t, 0.3, f, f * 0.995, a, 0.001, 0.05 + 0.08 * rnd(), 'sine');
      addSweep(d, RATE, t, 0.12, f * 2.73, f * 2.7, a * 0.5, 0.001, 0.025, 'sine');
    }),
  );
/** A plate gives way at once. */
const crack = (m: Mix, salt: number, at: number, amp: number): Mix =>
  m.wide(salt, (d, rnd) => {
    addNoise(d, RATE, at, 0.05, 9000, 3500, 0.8, 'hp', amp * 1.4, 0.001, 0.012, rnd, 'white');
    addNoise(d, RATE, at, 0.3, 5200, 1400, 0.9, 'bp', amp, 0.002, 0.09, rnd, 'white');
  });
/** The rim of a glass, rubbed: a few tones that beat against each other. */
const sing = (m: Mix, at: number, len: number, hz: number, to: number, amp: number): Mix =>
  m.mid((d) => {
    for (const [k, part] of [1, 1.007, 2.32, 3.9].entries())
      addSweep(d, RATE, at, len, hz * part, to * part, amp / (k + 1), len * 0.4, len * 0.7, 'sine');
  });
const swish = (m: Mix, salt: number, at: number, len: number, f0: number, f1: number, amp: number): Mix =>
  m.wide(salt, (d, rnd) => addNoise(d, RATE, at, len, f0, f1, 1.2, 'bp', amp, len * 0.35, len * 0.4, rnd, 'pink'));

export const GLASS_MIXES: Readonly<Record<string, () => Mix>> = {
  whet: () =>
    sing(swish(new Mix(0.5, 301), 1, 0, 0.5, 300, 900, 1), 0, 0.5, 620, 900, 0.3)
      .shape((u) => 0.1 + 0.9 * u * u)
      .done(1.4, 0.42),
  slash: () =>
    swish(swish(new Mix(1.1, 302), 1, 0, 0.26, 4200, 700, 3), 2, 0, 0.4, 900, 160, 2.4)
      .steel(0.01, 1180, 0.5, 0.35)
      .weight(0, 110, 0.7, 0.12)
      .done(1.9, 0.88)
      .settle(0.3, 0.25),
  shiver: () =>
    chime(crack(new Mix(1.4, 303), 1, 0, 1.3), 2, 60, 0, 0.9, 2300, 0.35)
      .done(1.6, 0.62)
      .settle(0.3, 0.35),
  whisk: () =>
    sing(swish(new Mix(0.8, 304), 1, 0, 0.24, 1200, 5200, 2.4), 0, 0.5, 1500, 2100, 0.35)
      .done(1.6, 0.62)
      .settle(0.15, 0.2),
  furrow: () => {
    const m = new Mix(1.3, 305).tape('slam', 0, 0, 0.6, 0.9).weight(0, 100, 0.8, 0.14);
    for (let k = 0; k < 7; k++)
      sing(crack(m, 10 + k, 0.037 * k, 0.55), 0.037 * k, 0.6, 520 + 70 * k, 515 + 70 * k, 0.16);
    return m.rubble(3, 50, 0, 0.6, 0.9, 0.5, 700).done(1.9, 0.86).settle(0.3, 0.3);
  },
  shatter: () =>
    chime(
      chime(crack(crack(new Mix(2.2, 306), 1, 0, 1.8), 2, 0.05, 1.3), 3, 120, 0, 1.4, 2100, 0.4),
      4,
      40,
      0.3,
      1.3,
      1300,
      0.3,
    )
      .tape('slam', 0, 0, 0.4, 1.1)
      .weight(0, 120, 0.6, 0.1)
      .done(1.8, 0.86)
      .settle(0.6, 0.4),
  ruffle: () =>
    swish(swish(new Mix(0.62, 307), 1, 0, 0.3, 200, 700, 1.6), 2, 0.26, 0.34, 260, 1100, 2)
      .shape((u) => 0.3 + 0.7 * u)
      .done(1.4, 0.5),
  dart: () =>
    chime(crack(swish(new Mix(0.75, 308), 1, 0, 0.22, 900, 5000, 2.2), 2, 0.24, 1), 3, 14, 0.24, 0.3, 2600, 0.3)
      .weight(0.24, 130, 0.6, 0.07)
      .done(1.7, 0.7)
      .settle(0.1, 0.2),
  recall: () =>
    chime(swish(sing(new Mix(1, 309), 0, 0.4, 900, 1900, 0.4), 1, 0, 0.36, 5200, 900, 2.6), 2, 40, 0.24, 0.3, 2400, 0.3)
      .steel(0.27, 900, 0.4, 0.25)
      .done(1.7, 0.74)
      .settle(0.2, 0.25),
  furl: () => swish(new Mix(0.45, 310), 1, 0, 0.42, 700, 180, 2).done(1.4, 0.5),
  vanish: () =>
    chime(crack(swish(new Mix(1.5, 311), 1, 0, 0.5, 240, 2600, 3), 2, 0.12, 1.4), 3, 70, 0.12, 0.8, 2200, 0.35)
      .tape('slam', 0, 0, 0.7, 0.9)
      .weight(0, 96, 0.9, 0.16)
      .done(1.9, 0.86)
      .settle(0.4, 0.3),
  stoop: () =>
    sing(swish(new Mix(0.3, 312), 1, 0, 0.3, 3200, 500, 2.6), 0, 0.3, 1900, 700, 0.5)
      .shape((u) => u * u)
      .done(1.5, 0.7),
  crash: () =>
    chime(crack(crack(new Mix(2.6, 313), 1, 0, 2), 2, 0.1, 1.6), 3, 130, 0.08, 1.4, 1900, 0.35)
      .tape('boom', 0, 0, 1, 0.8)
      .tape('slam', 0, 0, 1, 0.7)
      .weight(0, 104, 1.4, 0.26)
      .rubble(4, 70, 0.05, 1.3, 0.9, 0.6, 620)
      .done(2.1, 0.96)
      .settle(0.7, 0.45),
  intone: () =>
    swish(sing(sing(new Mix(1.8, 314), 0, 1.8, 196, 262, 0.7), 0.3, 1.5, 392, 587, 0.4), 1, 0, 1.8, 120, 700, 1.4)
      .shape((u) => 0.05 + 0.95 * u * u)
      .done(1.6, 0.66),
  rend: () =>
    sing(crack(swish(new Mix(1.4, 315), 1, 0, 0.3, 6000, 500, 3.4), 2, 0.01, 2), 0, 1.2, 1244, 1230, 0.5)
      .steel(0, 1560, 0.7, 0.6)
      .weight(0, 90, 1.1, 0.22)
      .done(2, 0.92)
      .settle(0.4, 0.35),
  // the panes are dragged apart and ring under the load
  pry: () => {
    const m = sing(sing(new Mix(0.75, 316), 0, 0.75, 92, 70, 1.4), 0, 0.75, 331, 247, 0.6);
    for (let k = 0; k < 7; k++) crack(m, 20 + k, 0.08 + 0.09 * k, 0.4 + 0.07 * k);
    return swish(m, 3, 0, 0.75, 180, 900, 2)
      .shape((u) => 0.35 + 0.65 * u)
      .done(1.9, 0.8);
  },
  firmament: () =>
    chime(
      chime(crack(crack(crack(new Mix(3.6, 317), 1, 0, 2.4), 2, 0.05, 2), 3, 0.13, 1.6), 4, 200, 0, 2.2, 1700, 0.36),
      5,
      60,
      0.4,
      2,
      900,
      0.3,
    )
      .tape('boom', 0, 0, 1.2, 0.62)
      .tape('boom', 0, 0.05, 0.8, 0.85)
      .tape('slam', 0, 0, 1, 0.55)
      .weight(0, 84, 1.9, 0.4)
      .rubble(6, 90, 0.05, 1.8, 0.9, 0.6, 480)
      .done(2.2, 0.98)
      .settle(1.2, 0.6),
  thorns: () => {
    const m = new Mix(1.7, 318).tape('slam', 0, 0, 0.7, 1.1).weight(0, 112, 0.9, 0.14);
    for (let k = 0; k < 9; k++) crack(m, 10 + k, 0.03 * k, 0.9);
    return chime(m, 3, 80, 0.1, 1, 2300, 0.32).done(1.9, 0.86).settle(0.4, 0.35);
  },
  gather: () =>
    chime(swish(sing(new Mix(1.6, 319), 0, 1.6, 220, 440, 0.5), 1, 0, 1.6, 200, 1500, 1.6), 2, 50, 0, 1.5, 2600, 0.12)
      .shape((u) => 0.08 + 0.92 * u * u)
      .done(1.6, 0.68),
  unveil: () =>
    chime(crack(crack(new Mix(2.8, 320), 1, 0, 2.2), 2, 0.07, 1.8), 3, 150, 0, 1.7, 2000, 0.36)
      .tape('boom', 0, 0, 1.1, 0.75)
      .weight(0, 98, 1.5, 0.28)
      .rush(4, 1600, 200, 3, 1)
      .done(2.1, 0.96)
      .settle(0.8, 0.45),
};
