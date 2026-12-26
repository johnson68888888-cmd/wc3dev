// The sunken court's cast sounds: heavy water, bubbles, chains of drops, and the leviathan's voice.
import { addNoise, addSweep } from '@wc3dev/sfx';
import { Mix, RATE, throbs } from './cast-mix.ts';

/** A small blow's water: struck, thrown, dripping. */
const splash = (dur: number, seed: number, pitch: number) =>
  new Mix(dur, seed)
    .spray(1, 0, dur, 1900 * pitch, 500 * pitch, 1.6, 0.004, dur * 0.2)
    .drops(2, 14, 0.03, dur * 0.7, 1.4, 0.5, 620 * pitch);

export const COURT_MIXES: Readonly<Record<string, () => Mix>> = {
  // her trident spits a spear of water
  lance: () =>
    splash(0.8, 21, 1.2)
      .tape('cast:wind', 0, 0, 0.5, 1.5)
      .mid((d) => addSweep(d, RATE, 0, 0.3, 1500, 260, 0.5, 0.004, 0.07))
      .weight(0, 120, 0.5, 0.07)
      .done(1.5, 0.75)
      .settle(0.1, 0.16),
  // the ground dries: water runs backwards towards the mark
  draw: () =>
    new Mix(1, 22)
      .spray(1, 0, 1, 260, 2400, 2.4, 0.95, 0.4)
      .drops(2, 40, 0.1, 0.9, 0.5, 0.45, 420)
      .rush(3, 60, 220, 2.6, 0.8)
      .shape((u) => 0.1 + 0.9 * u * u)
      .done(1.5, 0.68),
  // three pulls, each deeper into the hole
  swirl: () => {
    const m = new Mix(1.55, 23);
    [0, 0.5, 1].forEach((t, i) => {
      m.spray(10 + i, t, 0.55, 1500 - i * 260, 240, 2.2 + i * 0.5, 0.05, 0.16)
        .weight(t, 84 - i * 9, 0.6 + i * 0.2, 0.12)
        .drops(20 + i, 14, t + 0.04, 0.4, 1.2, 0.4, 380 - i * 60);
    });
    return m.done(1.7, 0.8);
  },
  // and the hole claps shut
  shut: () =>
    new Mix(2.2, 24)
      .tape('boom', 1, 0, 0.7, 0.7)
      .tape('slam', 0, 0, 0.6, 0.8)
      .weight(0, 104, 1.1, 0.24)
      .spray(1, 0.01, 1.8, 3400, 420, 3, 0.02, 0.32)
      .drops(2, 60, 0.12, 1.6, 1.5, 0.5, 520)
      .done(1.9, 0.92)
      .settle(0.3, 0.4),
  // two walls of sea rise on either side
  swell: () =>
    new Mix(1.4, 25)
      .tape('thunder', 1, 0, 0.6, 0.6)
      .rush(1, 60, 420, 3.2, 0.8)
      .spray(2, 0.2, 1.2, 420, 2900, 2.4, 1.1, 0.4)
      .drops(3, 30, 0.2, 1.1, 0.6, 0.35, 460)
      .shape((u) => 0.1 + 0.9 * u ** 1.7)
      .done(1.6, 0.74),
  // and meet
  walls: () =>
    new Mix(2.8, 26)
      .tape('boom', 0, 0, 0.9, 0.62)
      .tape('crash', 0, 0.02, 0.45, 0.7)
      .tape('slam', 0, 0, 0.8, 0.74)
      .weight(0, 112, 1.25, 0.3)
      .spray(1, 0, 2.4, 4200, 380, 3.6, 0.012, 0.42)
      .spray(2, 0.4, 2.2, 1500, 600, 1, 0.2, 0.5)
      .drops(3, 90, 0.25, 2.1, 1.6, 0.5, 560)
      .done(2.1, 0.96)
      .settle(0.34, 0.5),
  // a curtain of water closes round her
  veil: () =>
    new Mix(1.5, 27)
      .spray(1, 0, 1.4, 500, 2600, 2.2, 0.35, 0.4)
      .drops(2, 44, 0.05, 1.2, 1, 0.4, 900)
      .mid((d) => {
        for (const [k, f] of [392, 587, 784].entries())
          addSweep(d, RATE, 0.1 + k * 0.09, 1.2, f, f * 1.01, 0.16, 0.08, 0.4);
      })
      .done(1.4, 0.7),
  // the whole shore is sucked dry while something calls below
  ebb: () =>
    new Mix(2, 28)
      .tape('thunder', 0, 0, 0.5, 0.55)
      .rush(1, 1400, 90, 2.2, 0.9)
      .spray(2, 0.3, 1.7, 240, 3200, 2.4, 1.6, 0.5)
      .call(0.35, [58, 92, 71, 118], 0.5, 0.9)
      .drops(3, 40, 0.5, 1.4, 0.5, 0.35, 380)
      .shape((u) => 0.14 + 0.86 * u ** 1.6)
      .heart(throbs(0.2, 2), 0.85)
      .done(1.5, 0.62),
  // it breaks the surface, roaring, and draws breath
  rise: () =>
    new Mix(2, 29)
      .tape('roar', 0, 0.45, 0.8, 0.5)
      .call(0.4, [70, 128, 96, 150], 0.48, 1.1)
      .spray(1, 0.35, 1.6, 2800, 700, 3, 0.08, 0.5)
      .weight(0.4, 78, 0.9, 0.3)
      .rush(2, 200, 2600, 2, 1.2)
      .drops(3, 50, 0.5, 1.4, 1, 0.4, 460)
      .done(1.3, 0.8)
      .settle(0.75, 0.6),
  // the jaws and the wave behind them
  gulp: () =>
    new Mix(1.9, 30)
      .tape('boom', 2, 0, 1, 0.52)
      .tape('slam', 0, 0, 0.9, 0.62)
      .tape('crash', 1, 0.03, 0.5, 0.62)
      .weight(0, 122, 1.4, 0.36)
      .spray(1, 0, 1.7, 5200, 420, 3.8, 0.01, 0.4)
      .drops(2, 60, 0.2, 1.5, 1.4, 0.45, 480)
      .done(2.2, 0.98)
      .settle(0.4, 0.45),
  // the tail comes down last
  tail: () =>
    new Mix(3.4, 31)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.1, 7000, 1200, 0.8, 'lp', 1.7, 0.001, 0.02, rnd, 'white'))
      .tape('boom', 0, 0, 1, 0.55)
      .tape('thunder', 0, 0.02, 0.7, 0.75)
      .weight(0, 128, 1.4, 0.42)
      .spray(2, 0.01, 2.8, 4600, 340, 3.8, 0.015, 0.55)
      .spray(3, 0.7, 2.6, 900, 380, 1.1, 0.4, 0.8)
      .drops(4, 120, 0.3, 2.8, 1.5, 0.5, 520)
      .done(2.2, 0.98)
      .settle(0.4, 0.65),
  // the guard's hammer lands
  hammer: () =>
    new Mix(0.95, 32)
      .tape('hammer', 0, 0, 0.7, 0.6)
      .tape('slam', 0, 0, 0.8, 0.9)
      .weight(0, 98, 0.9, 0.13)
      .spray(1, 0, 0.7, 1800, 400, 1.2, 0.005, 0.1)
      .done(1.7, 0.8)
      .settle(0.12, 0.16),
  // iron drags up over his head
  haul: () =>
    new Mix(1.42, 33)
      .tape('anvil', 0, 0.1, 0.25, 0.42, true)
      .rush(1, 70, 260, 3, 0.8)
      .drops(2, 20, 0.2, 1, 0.6, 0.35, 340)
      .shape((u) => 0.1 + 0.9 * u * u)
      .wide(3, (d, rnd) => addNoise(d, RATE, 1.2, 0.22, 260, 2000, 1.2, 'bp', 1.6, 0.2, 0.05, rnd))
      .done(1.5, 0.62),
  // and comes down with the sea behind it
  slam: () =>
    new Mix(2.2, 34)
      .tape('slam', 0, 0, 1, 0.7)
      .tape('boom', 0, 0, 0.8, 0.7)
      .tape('hammer', 0, 0, 0.6, 0.5)
      .weight(0, 108, 1.2, 0.26)
      .rubble(1, 24, 0.03, 0.8, 1.4, 0.5, 620)
      .spray(2, 0.03, 1.8, 3000, 420, 2.8, 0.06, 0.32)
      .drops(3, 40, 0.3, 1.5, 1.4, 0.4, 480)
      .done(2, 0.94)
      .settle(0.3, 0.4),
  // a pearl leaves the staff
  pearl: () =>
    new Mix(0.55, 35)
      .mid((d) => {
        addSweep(d, RATE, 0, 0.45, 620, 940, 0.7, 0.006, 0.09);
        addSweep(d, RATE, 0.02, 0.4, 1240, 1890, 0.25, 0.006, 0.07);
      })
      .drops(1, 6, 0.05, 0.3, 1, 0.4, 900)
      .done(1.2, 0.5),
  // healing water leaps from one to the next
  mend: () =>
    new Mix(1.7, 36)
      .mid((d) => {
        for (const [k, f] of [523, 659, 784, 1047, 1319].entries())
          addSweep(d, RATE, k * 0.22, 0.9, f, f * 1.005, 0.4, 0.012, 0.22);
      })
      .spray(1, 0, 1.5, 700, 1900, 0.8, 0.3, 0.4)
      .drops(2, 26, 0.05, 1.3, 1, 0.35, 1100)
      .done(1.3, 0.62),
  // a spear leaves the hand
  throw: () =>
    new Mix(0.5, 37)
      .tape('twang', 0, 0, 0.35, 0.6)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.4, 2600, 600, 1.4, 'bp', 2, 0.03, 0.08, rnd))
      .weight(0, 140, 0.4, 0.05)
      .done(1.4, 0.62),
  // the great throw, with a wake tearing after it
  pierce: () =>
    new Mix(1.4, 38)
      .tape('ballista', 0, 0, 0.7, 0.75)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.7, 5200, 500, 1.3, 'bp', 2.8, 0.01, 0.13, rnd, 'white'))
      .spray(2, 0.03, 1.2, 2600, 500, 2, 0.05, 0.22)
      .weight(0, 124, 0.9, 0.12)
      .drops(3, 26, 0.15, 1, 1.4, 0.4, 700)
      .done(1.7, 0.84),
  // one claw shuts
  claw: () =>
    new Mix(0.4, 39)
      .tape('crack', 0, 0, 0.8, 0.8)
      .rubble(1, 5, 0, 0.05, 1, 0.8, 1300)
      .weight(0, 130, 0.5, 0.05)
      .done(1.5, 0.6)
      .settle(0.05, 0.08),
  // both shut on armour
  shear: () =>
    new Mix(1.1, 40)
      .tape('crack', 0, 0, 0.9, 0.55)
      .tape('anvil', 0, 0.01, 0.5, 0.75)
      .tape('slam', 0, 0, 0.6, 1)
      .weight(0, 116, 0.9, 0.12)
      .rubble(1, 14, 0.01, 0.35, 1.3, 0.7, 1500)
      .done(1.8, 0.86)
      .settle(0.12, 0.18),
  // current runs along her arms
  arc: () =>
    new Mix(0.75, 41)
      .tape('zap', 0, 0, 0.7, 0.75)
      .drops(1, 10, 0.05, 0.5, 1, 0.4, 700)
      .done(1.4, 0.62)
      .settle(0.12, 0.18),
  // she lets the mines go, one spasm after another
  lay: () => {
    const m = new Mix(1.1, 42);
    [0, 0.25, 0.5].forEach((t, i) => {
      m.drops(1 + i, 9, t, 0.22, 1, 0.7, 260 + i * 40).spray(5 + i, t, 0.3, 600, 260, 1, 0.03, 0.08);
    });
    return m.done(1.4, 0.55);
  },
  // one of them bursts
  mine: () =>
    new Mix(1, 43)
      .tape('zap', 0, 0, 0.45, 0.6)
      .weight(0, 122, 1, 0.13)
      .spray(1, 0, 0.9, 3600, 460, 2.4, 0.008, 0.15)
      .drops(2, 20, 0.06, 0.7, 1.4, 0.45, 640)
      .done(1.8, 0.8)
      .settle(0.12, 0.2),
  // The spear bursts at the target, independently of the trident's release.
  jet: () => splash(0.85, 44, 0.83).weight(0, 174, 0.84, 0.075).done(1.4, 0.68).settle(0.08, 0.13),
  // A curtain of heavy water falls outward when the protective sphere gives way.
  spill: () =>
    splash(1.65, 45, 0.68)
      .weight(0, 96, 1.45, 0.18)
      .spray(3, 0, 1.45, 930, 230, 1.6, 0.008, 0.36)
      .drops(4, 32, 0.14, 1.1, 0.75, 0.54, 418)
      .done(1.7, 0.82)
      .settle(0.14, 0.23),
  // A short pressure dent in the shield, and each of the eddy's inward tugs.
  dent: () =>
    new Mix(0.51, 46)
      .weight(0, 196, 0.55, 0.08)
      .spray(1, 0, 0.45, 1700, 345, 1.04, 0.004, 0.086)
      .drops(2, 5, 0.027, 0.34, 1.1, 0.38, 567)
      .done(1.3, 0.67)
      .settle(0.046, 0.075),
  drag: () =>
    new Mix(0.48, 47)
      .weight(0, 108, 0.63, 0.07)
      .spray(3, 0, 0.46, 352, 1280, 0.96, 0.04, 0.122)
      .rush(1, 85, 251, 0.88, 0.35)
      .done(1.4, 0.74)
      .settle(0.06, 0.084),
};
