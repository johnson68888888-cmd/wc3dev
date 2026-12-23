// The sky forge's towers and machines: each weapon its own voice. Short, for many are heard at once.
import { addNoise, addSweep } from '@wc3dev/sfx';
import { Mix, RATE } from './cast-mix.ts';

const crack = (m: Mix, amp: number): Mix =>
  m.wide(91, (d, rnd) => addNoise(d, RATE, 0, 0.08, 9000, 1200, 0.8, 'lp', amp, 0.0008, 0.014, rnd, 'white'));
/** A rocket leaving: ignition and the hiss behind it. */
const jet = (dur: number, seed: number, low: number): Mix =>
  new Mix(dur, seed).wide(1, (d, rnd) => {
    addNoise(d, RATE, 0, dur, low * 2.4, low, 0.8, 'bp', 2, 0.015, dur * 0.35, rnd, 'pink');
    addNoise(d, RATE, 0, dur, 6000, 2400, 0.8, 'bp', 0.5, 0.01, dur * 0.2, rnd, 'white');
  });

export const ARMS_MIXES: Readonly<Record<string, () => Mix>> = {
  shot: () =>
    crack(new Mix(0.8, 81), 1.5)
      .tape('boom', 0, 0, 0.5, 1.25)
      .weight(0, 128, 0.9, 0.08)
      .steel(0.16, 320, 0.1, 0.05)
      .done(1.9, 0.8)
      .settle(0.06, 0.12),
  // three rounds of the storm gun
  rounds: () => {
    const m = new Mix(0.32, 82);
    for (let k = 0; k < 3; k++)
      m.wide(10 + k, (d, rnd) =>
        addNoise(d, RATE, k * 0.045, 0.06, 5200, 700, 0.8, 'lp', 1.3, 0.0008, 0.012, rnd, 'white'),
      ).weight(k * 0.045, 150, 0.45, 0.018);
    return m.drops(20, 4, 0.1, 0.2, 1, 0.12, 2600).done(1.8, 0.6);
  },
  rail: () =>
    crack(new Mix(1.6, 83), 2.2)
      .tape('boom', 1, 0, 0.8, 0.85)
      .steel(0, 210, 0.4, 0.25)
      .weight(0, 120, 1.1, 0.16)
      .rush(2, 4200, 500, 1, 1.6)
      .done(2, 0.9)
      .settle(0.12, 0.26),
  bolt: () =>
    crack(new Mix(1.5, 84), 2)
      .tape('zap', 0, 0, 0.7, 0.8)
      .tape('thunder', 1, 0, 0.6, 1.2)
      .weight(0, 104, 0.7, 0.12)
      .arcs(1, 16, 0.01, 0.5, 1.6, 0.8)
      .done(1.8, 0.82)
      .settle(0.12, 0.28),
  // five leaps
  chain: () => {
    const m = new Mix(0.85, 85);
    for (let k = 0; k < 5; k++)
      m.arcs(k, 5, k * 0.075, 0.06, 1, 0.9 - k * 0.1).weight(k * 0.075, 170 - k * 12, 0.3, 0.025);
    return m.tape('zap', 0, 0, 0.45, 1.25).done(1.6, 0.66);
  },
  // the electromagnetic gun runs up through its rings
  coil: () =>
    new Mix(1.72, 86)
      .hum(0, 1.72, 60, 520, 0.6)
      .rush(1, 200, 3600, 1.2, 1.6)
      .arcs(2, 14, 0.8, 0.9, 0.5, 0.3)
      .shape((u) => 0.06 + 0.94 * u * u)
      .done(1.4, 0.5),
  lance: () =>
    crack(new Mix(1.9, 87), 2.2)
      .mid((d) => addSweep(d, RATE, 0, 0.5, 2600, 90, 0.9, 0.001, 0.12, 'tri'))
      .tape('boom', 0, 0, 0.7, 0.9)
      .weight(0, 126, 1.1, 0.18)
      .arcs(1, 24, 0.02, 0.8, 1.5, 0.6)
      .done(2, 0.9)
      .settle(0.14, 0.32),
  rocket: () => jet(0.8, 88, 420).weight(0, 110, 0.4, 0.05).done(1.6, 0.55),
  blast: () =>
    crack(new Mix(1.2, 89), 1.2)
      .tape('boom', 1, 0, 0.9, 1)
      .weight(0, 108, 0.9, 0.12)
      .rubble(1, 10, 0.03, 0.5, 1.4, 0.35, 900)
      .done(1.9, 0.8)
      .settle(0.1, 0.2),
  lift: () => jet(2.1, 90, 240).tape('boom', 0, 0, 0.5, 0.8).weight(0, 80, 0.8, 0.4).done(1.8, 0.75),
  siege: () =>
    crack(new Mix(3.2, 91), 2.2)
      .tape('boom', 2, 0, 1, 0.55)
      .tape('thunder', 0, 0.01, 0.7, 0.8)
      .weight(0, 120, 1.4, 0.36)
      .rubble(1, 40, 0.06, 1.4, 1.5, 0.5, 640)
      .boil(2, 0.25, 0.5, 0.7)
      .done(2.1, 0.96)
      .settle(0.32, 0.45),
  // three stages of the dragon's cannon
  gather: () => {
    const m = new Mix(3.05, 92)
      .hum(0, 3.05, 36, 290, 0.8)
      .rush(1, 80, 3200, 2, 1.2)
      .arcs(2, 46, 0.6, 2.4, 0.45, 0.4)
      .shape((u) => 0.06 + 0.94 * u * u);
    [0.7, 1.45, 2.2].forEach((t, i) => {
      m.steel(t, 150 + 40 * i, 0.45, 0.22);
    });
    return m.done(1.6, 0.68);
  },
  doom: () =>
    crack(new Mix(3.4, 93), 2.4)
      .tape('boom', 2, 0, 1, 0.5)
      .tape('roar', 0, 0, 0.5, 0.5)
      .weight(0, 124, 1.5, 0.4)
      .hum(0, 1.15, 92, 56, 1.2)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0, 1.2, 1500, 700, 0.7, 'bp', 2.8, 0.01, 1.6, rnd, 'pink'))
      .arcs(3, 40, 0, 1.2, 1, 0.45)
      .rubble(4, 40, 1.3, 1.2, 1.4, 0.5, 700)
      .done(2.1, 0.97)
      .settle(1.2, 0.5),
  spark: () => new Mix(0.3, 94).arcs(1, 5, 0, 0.12, 1, 0.8).done(1.4, 0.4),
  punch: () =>
    new Mix(0.8, 95)
      .tape('hammer', 0, 0, 0.7, 0.7)
      .tape('slam', 0, 0, 0.6, 1)
      .weight(0, 110, 0.9, 0.09)
      .steel(0, 190, 0.3, 0.1)
      .done(1.8, 0.78)
      .settle(0.08, 0.14),
  quake: () =>
    crack(new Mix(2.1, 96), 1)
      .tape('slam', 0, 0, 1, 0.68)
      .tape('crash', 1, 0.01, 0.6, 0.72)
      .weight(0, 104, 1.2, 0.26)
      .rubble(1, 34, 0.03, 0.9, 1.4, 0.55, 640)
      .done(2, 0.9)
      .settle(0.24, 0.34),
  // steel fangs with current in them
  rend: () =>
    new Mix(0.7, 97)
      .tape('slash', 0, 0, 0.9, 0.75)
      .arcs(1, 10, 0, 0.25, 1.2, 0.7)
      .steel(0, 420, 0.2, 0.07)
      .weight(0, 130, 0.45, 0.05)
      .done(1.6, 0.65),
  gust: () =>
    new Mix(1.1, 98)
      .tape('cast:wind', 0, 0, 0.9, 1)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.9, 500, 2200, 0.9, 'bp', 1.6, 0.08, 0.2, rnd))
      .done(1.5, 0.62),
  mend: () =>
    new Mix(1.1, 99)
      .mid((d) => {
        for (const [k, f] of [587, 740, 988].entries()) addSweep(d, RATE, k * 0.11, 0.8, f, f * 1.01, 0.4, 0.01, 0.2);
      })
      .hum(0, 0.8, 110, 165, 0.15)
      .done(1.2, 0.5),
  pulse: () =>
    new Mix(1.2, 100)
      .weight(0, 96, 1.1, 0.16)
      .hum(0, 0.7, 180, 60, 0.5)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.8, 1800, 300, 0.9, 'bp', 1.3, 0.01, 0.16, rnd))
      .done(1.7, 0.75)
      .settle(0.1, 0.25),
  leap: () =>
    new Mix(0.55, 101)
      .rush(1, 240, 1600, 2, 1)
      .weight(0, 92, 0.6, 0.06)
      .shape((u) => 1 - u)
      .done(1.5, 0.5),
  // a feather of the arbiter goes in and holds
  pin: () =>
    new Mix(0.8, 102)
      .tape('slash', 0, 0, 0.5, 1.2)
      .steel(0, 640, 0.6, 0.22)
      .steel(0.004, 961, 0.3, 0.16)
      .done(1.4, 0.55),
  blade: () =>
    new Mix(0.7, 103)
      .tape('slash', 0, 0, 1, 0.9)
      .steel(0, 540, 0.25, 0.12)
      .rush(1, 1800, 500, 1.2, 1.3)
      .done(1.5, 0.65)
      .settle(0.08, 0.16),
  part: () =>
    crack(new Mix(1.7, 104), 1.4)
      .tape('slash', 0, 0, 1, 0.55)
      .steel(0, 330, 0.5, 0.4)
      .weight(0, 100, 0.8, 0.14)
      .rush(1, 3000, 300, 1.4, 1.2)
      .done(1.7, 0.85)
      .settle(0.16, 0.36),
  // the scorpion's gun splits the ground
  rift: () =>
    crack(new Mix(2.4, 105), 1.8)
      .tape('boom', 1, 0, 0.8, 0.75)
      .tape('crash', 0, 0.04, 0.8, 0.8)
      .weight(0, 112, 1.1, 0.22)
      .rubble(1, 44, 0.05, 1.2, 1.2, 0.6, 760)
      .done(2, 0.9)
      .settle(0.4, 0.4),
  flame: () =>
    new Mix(1.1, 106)
      .tape('cast:fire', 0, 0, 0.9, 0.8)
      .tape('cast:arcane', 0, 0, 0.4, 0.6)
      .rush(1, 700, 1500, 1.6, 0.9)
      .done(1.6, 0.65)
      .settle(0.4, 0.25),
  bite: () =>
    new Mix(0.6, 107).tape('crack', 0, 0, 0.9, 0.7).steel(0, 260, 0.4, 0.08).weight(0, 120, 0.7, 0.07).done(1.7, 0.7),
  // crystals tear up through the ground, stand, and shatter
  crystal: () => {
    const m = crack(new Mix(2.6, 108), 1.2)
      .tape('slam', 0, 0, 0.9, 0.75)
      .tape('frostHeavy', 0, 0.02, 0.8, 0.8)
      .weight(0, 108, 1.1, 0.24)
      .rubble(1, 24, 0.02, 0.6, 1, 0.5, 1300);
    return m
      .tape('frost', 0, 0.95, 1, 0.7)
      .tape('boom', 1, 0.95, 0.7, 0.9)
      .weight(0.95, 96, 0.8, 0.18)
      .drops(2, 40, 0.97, 0.9, 1.4, 0.35, 2100)
      .done(1.9, 0.92)
      .settle(1.1, 0.4);
  },
  crush: () =>
    crack(new Mix(1.7, 109), 1)
      .tape('slam', 0, 0, 1, 0.7)
      .tape('hammer', 0, 0, 0.6, 0.5)
      .weight(0, 108, 1.2, 0.22)
      .rubble(1, 28, 0.03, 0.8, 1.4, 0.55, 680)
      .boil(2, 0.1, 0.35, 0.4)
      .done(2, 0.88)
      .settle(0.2, 0.3),
  // both fists go in and a hill is wrenched out
  dig: () =>
    new Mix(1.9, 110)
      .tape('slam', 0, 0, 0.8, 0.8)
      .weight(0, 92, 0.9, 0.18)
      .tape('crash', 1, 0.45, 0.7, 0.5)
      .rubble(1, 60, 0.3, 1.4, 0.8, 0.6, 520)
      .hum(0.3, 1.6, 30, 62, 0.8)
      .done(1.7, 0.75),
  shatter: () =>
    crack(new Mix(3, 111), 2)
      .tape('boom', 2, 0, 0.9, 0.6)
      .tape('crash', 0, 0, 1, 0.55)
      .tape('slam', 0, 0, 0.9, 0.6)
      .weight(0, 114, 1.4, 0.36)
      .rubble(1, 70, 0.03, 1.6, 1.4, 0.65, 620)
      .boil(2, 0.2, 0.6, 0.7)
      .done(2.1, 0.96)
      .settle(0.36, 0.46),
  // the dome gives way
  shield: () =>
    crack(new Mix(1.8, 112), 1.6)
      .tape('frostHeavy', 0, 0, 0.8, 0.9)
      .hum(0, 0.9, 330, 70, 0.7)
      .weight(0, 90, 0.9, 0.2)
      .arcs(1, 20, 0, 0.7, 1.4, 0.5)
      .done(1.7, 0.85)
      .settle(0.2, 0.35),
};
