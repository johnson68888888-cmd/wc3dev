// The bone emperor's sounds: dry bone on stone, old joints, earth and masonry torn out; no voice.
import { addNoise, addSweep, scatter } from '@wc3dev/sfx';
import { Mix, RATE } from './cast-mix.ts';

/** Bone struck on bone or stone: a dry crack with a few short, unrelated tones in it. */
const knock = (m: Mix, salt: number, at: number, hz: number, amp: number): Mix =>
  m
    .wide(salt, (d, rnd) => addNoise(d, RATE, at, 0.07, 6200, 900, 0.9, 'lp', amp * 1.3, 0.001, 0.014, rnd, 'white'))
    .mid((d) => {
      for (const [k, part] of [1, 2.76, 5.4, 8.1].entries())
        addSweep(d, RATE, at, 0.16, hz * part, hz * part * 0.96, (amp * 0.6) / (k + 1), 0.001, 0.05 / (k + 1), 'sine');
    });
/** Joints that take a load: small knocks, closer and closer together. */
const creak = (m: Mix, salt: number, at: number, len: number, hz: number, amp: number): Mix =>
  m.wide(salt, (d, rnd) =>
    scatter(Math.round(len * 34), at, len, 0.6, rnd, (t) => {
      addNoise(
        d,
        RATE,
        t,
        0.025,
        hz * (0.7 + rnd()),
        hz * 0.6,
        5,
        'bp',
        amp * (1 + 2 * rnd()),
        0.001,
        0.008,
        rnd,
        'pink',
      );
    }),
  );
const grind = (m: Mix, salt: number, at: number, len: number, f0: number, f1: number, amp: number): Mix =>
  m.wide(salt, (d, rnd) => addNoise(d, RATE, at, len, f0, f1, 1.1, 'bp', amp, len * 0.3, len * 0.8, rnd, 'pink'));

export const BONE_MIXES: Readonly<Record<string, () => Mix>> = {
  raise: () =>
    creak(new Mix(0.6, 101), 1, 0, 0.6, 900, 0.8)
      .shape((u) => 0.15 + 0.85 * u)
      .done(1.4, 0.4),
  rap: () =>
    knock(new Mix(1.1, 102), 1, 0, 410, 1.2)
      .tape('slam', 0, 0, 0.6, 1)
      .weight(0, 120, 0.8, 0.08)
      .rubble(2, 18, 0.01, 0.5, 0.9, 0.35, 1100)
      .done(1.8, 0.78)
      .settle(0.2, 0.25),
  toll: () =>
    knock(knock(new Mix(1.5, 103), 1, 0, 620, 1.4), 2, 0.05, 480, 1)
      .tape('slam', 0, 0, 0.5, 1.15)
      .rubble(3, 36, 0, 0.8, 0.8, 0.5, 1900)
      .weight(0, 96, 0.8, 0.12)
      .done(1.9, 0.86)
      .settle(0.3, 0.3),
  reach: () =>
    creak(new Mix(0.8, 104), 1, 0, 0.8, 700, 0.7)
      .rush(2, 80, 700, 3, 0.9)
      .shape((u) => 0.08 + 0.92 * u * u)
      .done(1.5, 0.55),
  scrape: () =>
    grind(grind(knock(new Mix(1.9, 105), 1, 0, 300, 0.8), 2, 0, 0.44, 420, 1500, 2.6), 3, 0, 0.4, 2400, 3900, 1)
      .tape('slam', 0, 0, 0.8, 0.7)
      .weight(0, 92, 1, 0.2)
      .rubble(4, 80, 0.02, 1.2, 1.1, 0.7, 640)
      .done(2, 0.9)
      .settle(0.45, 0.32),
  // five fingers through the crust, one after the other
  sprout: () => {
    const m = new Mix(0.9, 106).tape('slam', 0, 0, 0.7, 0.7).weight(0, 96, 0.8, 0.12);
    for (let k = 0; k < 5; k++) knock(m, 10 + k, 0.17 + 0.07 * k, 260 + 40 * k, 0.8);
    return grind(m, 2, 0.1, 0.8, 110, 420, 2.4).rubble(3, 80, 0.12, 0.7, 1, 0.6, 600).done(1.8, 0.75);
  },
  clutch: () =>
    knock(knock(new Mix(1.8, 107), 1, 0, 340, 1.3), 2, 0.03, 520, 1)
      .tape('slam', 0, 0, 0.9, 0.62)
      .weight(0, 104, 1.2, 0.2)
      .rubble(3, 50, 0.02, 1, 1, 0.55, 800)
      .done(2, 0.9)
      .settle(0.35, 0.3),
  inhale: () =>
    new Mix(1.12, 108)
      .tape('cast:wind', 0, 0, 0.5, 0.5)
      .rush(1, 90, 1300, 2.4, 1.1)
      .shape((u) => (u < 0.93 ? 0.06 + 0.94 * u * u : Math.max(0, 1 - (u - 0.93) * 18)))
      .done(1.6, 0.66),
  // a clap that is a bell without metal
  knell: () =>
    knock(knock(new Mix(3, 109), 1, 0, 196, 2), 2, 0.012, 291, 1.4)
      .tape('boom', 0, 0, 1, 0.7)
      .tape('slam', 0, 0, 1, 0.6)
      .mid((d) => {
        for (const [k, part] of [1, 2.02, 2.95, 4.2].entries())
          addSweep(d, RATE, 0, 2.6, 66 * part, 63 * part, 0.8 / (k + 1), 0.002, 0.9 / (k + 1), 'sine');
      })
      .weight(0, 112, 1.6, 0.3)
      .rubble(3, 40, 0.03, 1.1, 0.7, 0.4, 1500)
      .done(2.2, 0.97)
      .settle(0.9, 0.45),
  delve: () =>
    creak(new Mix(0.6, 110), 1, 0, 0.6, 600, 0.7)
      .rush(2, 60, 520, 2.4, 0.9)
      .shape((u) => 0.1 + 0.9 * u * u)
      .done(1.5, 0.55),
  // the ground is gripped and will not come
  wrench: () => {
    const m = new Mix(1.46, 111).tape('slam', 0, 0, 0.9, 0.55).weight(0, 90, 1.1, 0.2);
    for (let k = 0; k < 6; k++) knock(m, 20 + k, 0.05 + 0.045 * k, 210 + 30 * k, 0.8);
    return creak(grind(grind(m, 2, 0.1, 1.36, 60, 190, 3.2), 3, 0.5, 0.95, 240, 900, 1.4), 4, 0.4, 1.05, 420, 1.2)
      .rubble(5, 90, 0.05, 1.3, 0.9, 0.6, 480)
      .shape((u) => 0.6 + 0.4 * u)
      .done(1.9, 0.82);
  },
  uprooted: () =>
    new Mix(1.4, 112)
      .tape('boom', 1, 0, 0.9, 0.6)
      .tape('slam', 0, 0, 1, 0.5)
      .weight(0, 100, 1.4, 0.26)
      .rush(1, 700, 130, 0.6, 1.1)
      .rubble(2, 90, 0.02, 1.2, 1.1, 0.7, 520)
      .done(2.1, 0.93)
      .settle(0.3, 0.3),
  capsize: () =>
    knock(new Mix(3.4, 113), 1, 0, 150, 1.4)
      .tape('boom', 0, 0, 1.2, 0.42)
      .tape('slam', 0, 0, 1.2, 0.46)
      .tape('thunder', 0, 0.02, 0.4, 0.5)
      .weight(0, 116, 2, 0.45)
      .rubble(2, 150, 0.02, 2.2, 1.3, 0.85, 440)
      .done(2.4, 0.98)
      .settle(0.5, 0.55),
  crumble: () => {
    const m = new Mix(1.9, 114);
    for (let k = 0; k < 12; k++) knock(m, 30 + k, 0.06 + 0.1 * k + 0.02 * (k % 3), 260 + ((k * 97) % 330), 0.7);
    return m.rubble(2, 50, 0.1, 1.5, 0.9, 0.5, 900).done(1.7, 0.68);
  },
  portcullis: () =>
    knock(new Mix(1.9, 115), 1, 0, 170, 1.5)
      .tape('slam', 0, 0, 1, 0.55)
      .weight(0, 92, 1.3, 0.2)
      .mid((d) => {
        for (const hz of [183, 337, 529, 871]) addSweep(d, RATE, 0, 1.2, hz, hz * 0.99, 0.26, 0.001, 0.3, 'tri');
      })
      .rubble(2, 30, 0.02, 0.8, 1, 0.45, 800)
      .done(2, 0.88)
      .settle(0.3, 0.32),
  grasp: () =>
    creak(knock(new Mix(1, 116), 1, 0, 330, 1), 2, 0.05, 0.6, 520, 0.9)
      .tape('slam', 0, 0, 0.5, 0.8)
      .rubble(3, 24, 0.02, 0.7, 1, 0.45, 800)
      .done(1.7, 0.72)
      .settle(0.2, 0.2),
  palm: () =>
    knock(new Mix(0.9, 117), 1, 0, 230, 0.6)
      .tape('slam', 0, 0, 0.5, 0.75)
      .weight(0, 84, 0.9, 0.12)
      .rubble(2, 14, 0.02, 0.5, 0.8, 0.3, 700)
      .done(1.6, 0.6)
      .settle(0.15, 0.2),
};
