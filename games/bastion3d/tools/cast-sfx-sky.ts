// The pale emperor's sounds: coils and thunder in his first form, rock, gravity and a star in his second.
import { addNoise, addSweep } from '@wc3dev/sfx';
import { Mix, RATE, throbs } from './cast-mix.ts';

/** A crack of air right on the blow. */
const snap = (m: Mix, salt: number, amp = 1.6): Mix =>
  m.wide(salt, (d, rnd) => addNoise(d, RATE, 0, 0.1, 8000, 1000, 0.8, 'lp', amp, 0.001, 0.02, rnd, 'white'));
/** A limb the size of a tree whipped through the air, over at `dur`. */
const whip = (dur: number, seed: number, low: number): Mix =>
  new Mix(dur, seed)
    .rush(1, low, low * 9, 3, 0.9)
    .shape((u) => 0.05 + 0.95 * u ** 3)
    .wide(2, (d, rnd) => addNoise(d, RATE, dur - 0.2, 0.2, 300, 2600, 1.2, 'bp', 1.7, 0.18, 0.05, rnd));

export const EMPEROR_MIXES: Readonly<Record<string, () => Mix>> = {
  // first form: the fist draws back, its coils loading
  cock: () => whip(0.8, 51, 80).hum(0, 0.8, 55, 160, 0.35).arcs(3, 10, 0.2, 0.55, 0.5, 0.4).done(1.4, 0.55),
  // it lands with lightning on it
  fulgur: () =>
    snap(new Mix(2.4, 52), 1)
      .tape('thunder', 0, 0, 0.9, 0.95)
      .tape('slam', 0, 0, 0.9, 0.72)
      .tape('zap', 0, 0.01, 0.6, 0.7)
      .weight(0, 112, 1.2, 0.26)
      .steel(0, 118, 0.35, 0.22)
      .arcs(2, 26, 0.03, 0.9, 1.6, 0.7)
      .rubble(3, 24, 0.05, 0.9, 1.4, 0.45, 760)
      .done(2, 0.95)
      .settle(0.26, 0.36),
  // both wings are wrenched back as far as they go
  spread: () =>
    new Mix(0.97, 53)
      .tape('anvil', 0, 0.05, 0.25, 0.4, true)
      .rush(1, 60, 480, 3, 0.8)
      .hum(0, 0.97, 48, 130, 0.35)
      .shape((u) => 0.1 + 0.9 * u * u)
      .done(1.5, 0.62),
  // and clapped together
  clap: () =>
    snap(new Mix(2.4, 54), 1, 2)
      .tape('boom', 0, 0, 0.8, 0.7)
      .tape('cast:wind', 0, 0.02, 0.8, 0.6)
      .steel(0, 96, 0.6, 0.4)
      .steel(0.012, 143, 0.4, 0.3)
      .weight(0, 104, 1.1, 0.24)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0.02, 1.2, 500, 3200, 0.9, 'bp', 1.7, 0.16, 0.24, rnd))
      .done(1.9, 0.92)
      .settle(0.4, 0.4),
  // he draws breath through the core
  inhale: () =>
    new Mix(1, 55)
      .tape('cast:wind', 0, 0, 0.5, 0.8, true)
      .rush(1, 180, 2600, 2.6, 1.4)
      .hum(0, 1, 70, 210, 0.4)
      .shape((u) => 0.08 + 0.92 * u * u)
      .done(1.5, 0.62),
  // a breath of plasma swept over the field
  breath: () =>
    new Mix(2.1, 56)
      .tape('roar', 0, 0, 0.6, 0.62)
      .tape('cast:fire', 0, 0, 0.8, 0.6)
      .wide(1, (d, rnd) => {
        addNoise(d, RATE, 0, 1.6, 900, 1700, 0.8, 'bp', 2.2, 0.04, 1.6, rnd, 'pink');
        addNoise(d, RATE, 0, 1.5, 5200, 3400, 0.9, 'bp', 0.5, 0.04, 1.4, rnd, 'white');
      })
      .hum(0, 1.5, 96, 72, 0.4)
      .arcs(2, 34, 0, 1.4, 1, 0.4)
      .done(1.8, 0.82)
      .settle(1.45, 0.12),
  // what it burnt goes off, place by place
  geyser: () =>
    new Mix(1, 57)
      .tape('boom', 1, 0, 0.7, 0.95)
      .weight(0, 104, 0.8, 0.12)
      .arcs(1, 12, 0, 0.3, 1.4, 0.7)
      .rubble(2, 12, 0.02, 0.5, 1.4, 0.4, 900)
      .done(1.8, 0.75)
      .settle(0.1, 0.18),
  // three rings run up and lock one after another, then the core climbs
  rings: () => {
    const m = new Mix(2.5, 58)
      .hum(0, 2.5, 38, 230, 0.75)
      .rush(1, 90, 3000, 2, 1.3)
      .shape((u) => 0.1 + 0.9 * u ** 1.8);
    [0.98, 1.43, 1.88].forEach((t, i) => {
      m.steel(t, 170 + i * 46, 0.5, 0.2).weight(t, 88, 0.45, 0.08);
    });
    return m.arcs(2, 40, 0.6, 1.9, 0.5, 0.35).done(1.6, 0.7);
  },
  // the barrel lets go and burns for a second and a half, then the trench goes up
  cannon: () => {
    const m = snap(new Mix(4, 59), 1, 2)
      .tape('boom', 2, 0, 1, 0.55)
      .tape('thunder', 0, 0, 0.8, 0.8)
      .weight(0, 122, 1.4, 0.36)
      .hum(0, 1.45, 84, 60, 1.1)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0, 1.45, 1800, 900, 0.7, 'bp', 2.6, 0.01, 1.8, rnd, 'pink'))
      .arcs(3, 50, 0, 1.5, 1, 0.45);
    for (let k = 0; k < 6; k++)
      m.tape('boom', k % 3, 1.65 + k * 0.075, 0.55, 0.8 - k * 0.04).weight(1.65 + k * 0.075, 104 - k * 6, 0.55, 0.16);
    return m
      .rubble(4, 40, 1.7, 1.4, 1.5, 0.45, 700)
      .done(2.1, 0.97)
      .shape((u) => Math.min(1, (1 - u) * 2.4));
  },
  // kneeling steel begins to move
  stir: () =>
    new Mix(1.6, 60)
      .hum(0, 1.6, 30, 120, 0.7)
      .steel(0.25, 82, 0.35, 0.3)
      .steel(0.8, 104, 0.4, 0.3)
      .steel(1.2, 131, 0.4, 0.25)
      .rush(1, 60, 300, 2, 0.8)
      .shape((u) => 0.2 + 0.8 * u)
      .done(1.4, 0.6),
  roar: () =>
    new Mix(2.6, 61)
      .tape('roar', 0, 0, 1, 0.55)
      .tape('horn', 0, 0, 0.45, 0.5)
      .weight(0, 90, 0.9, 0.3)
      .hum(0, 1.8, 74, 58, 0.6)
      .steel(0.03, 98, 0.3, 0.5)
      .done(1.6, 0.9)
      .settle(1.2, 0.5),
  // the first form is wrung shut: everything in him climbs until it has nowhere to go
  surge: () =>
    new Mix(2.6, 62)
      .tape('boom', 1, 2.6 - 2.086 / 0.9, 0.8, 0.9, true)
      .hum(0, 2.6, 42, 330, 0.8)
      .rush(1, 120, 4200, 2.4, 1.3)
      .arcs(2, 70, 0.3, 2.3, 0.45, 0.5)
      .shape((u) => 0.08 + 0.92 * u * u)
      .heart(throbs(0.3, 2.6), 0.9)
      .done(1.7, 0.78),
  // and he is out
  unveil: () =>
    snap(new Mix(3.4, 63), 1, 2)
      .tape('boom', 2, 0, 1, 0.5)
      .tape('thunder', 1, 0, 0.8, 0.7)
      .tape('roar', 0, 0.5, 0.9, 0.48)
      .weight(0, 124, 1.4, 0.4)
      .steel(0.02, 88, 0.5, 0.6)
      .arcs(2, 50, 0.05, 1.6, 1.4, 0.5)
      .done(2, 0.97)
      .settle(1.5, 0.6),
  // second form: the claw of light goes up and comes over
  swing: () => whip(0.6, 64, 60).hum(0, 0.6, 90, 210, 0.25).done(1.5, 0.6),
  // it hits, drags, and four tenths later the furrows burst
  maul: () =>
    snap(new Mix(2.3, 65), 1)
      .tape('slam', 0, 0, 1, 0.66)
      .tape('crash', 0, 0.01, 0.7, 0.75)
      .weight(0, 116, 1.3, 0.24)
      .rubble(2, 26, 0.02, 0.36, 1, 0.7, 980)
      .tape('boom', 1, 0.42, 0.8, 0.85)
      .weight(0.42, 96, 0.85, 0.2)
      .arcs(3, 24, 0.42, 0.5, 1.4, 0.6)
      .rubble(4, 22, 0.48, 0.9, 1.5, 0.4, 700)
      .done(2, 0.95)
      .settle(0.6, 0.3),
  // he kicks off the ground and is gone
  launch: () =>
    snap(new Mix(1.5, 66), 1)
      .tape('boom', 0, 0, 0.7, 0.9)
      .weight(0, 110, 1, 0.18)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0, 1.4, 1200, 220, 0.9, 'bp', 2.4, 0.02, 0.4, rnd, 'pink'))
      .rubble(3, 16, 0.03, 0.6, 1.4, 0.4, 800)
      .done(1.7, 0.85)
      .settle(0.2, 0.3),
  // something comes down from very high up
  fall: () =>
    new Mix(1.3, 67)
      .rush(1, 3400, 240, 2.4, 2)
      .rush(2, 700, 90, 2.8, 0.8)
      .mid((d) => addSweep(d, RATE, 0, 1.3, 1500, 130, 0.35, 1.1, 1, 'tri'))
      .shape((u) => 0.06 + 0.94 * u ** 2.2)
      .done(1.5, 0.78),
  crater: () =>
    snap(new Mix(3.6, 68), 1, 2)
      .tape('boom', 2, 0, 1, 0.5)
      .tape('slam', 0, 0, 1, 0.6)
      .tape('crash', 0, 0.05, 0.8, 0.62)
      .weight(0, 120, 1.5, 0.4)
      .rubble(2, 60, 0.05, 1.6, 1.5, 0.55, 640)
      .boil(3, 0.3, 0.7, 0.9)
      .done(2.2, 0.98)
      .settle(0.4, 0.55),
  // the light of four wings hardens into one blade
  forge: () =>
    new Mix(1.55, 69)
      .hum(0, 1.55, 62, 248, 0.5)
      .mid((d) => {
        for (const [k, f] of [294, 440, 587, 880].entries())
          addSweep(d, RATE, 0.1 + k * 0.2, 1.4 - k * 0.2, f, f * 1.03, 0.2, 0.5, 1.2);
      })
      .steel(0.75, 196, 0.3, 0.5)
      .rush(1, 200, 2800, 1.6, 1.2)
      .shape((u) => 0.12 + 0.88 * u * u)
      .wide(2, (d, rnd) => addNoise(d, RATE, 1.3, 0.25, 240, 2800, 1.1, 'bp', 2, 0.22, 0.05, rnd))
      .done(1.5, 0.7),
  // it lands along its whole length; half a second later the cut erupts to its far end, and claps shut
  cleft: () => {
    const m = snap(new Mix(3.8, 70), 1, 2)
      .tape('slam', 0, 0, 1, 0.58)
      .tape('boom', 0, 0, 0.9, 0.6)
      .steel(0, 104, 0.5, 0.5)
      .weight(0, 122, 1.4, 0.32)
      .rubble(2, 44, 0.02, 0.5, 1, 0.8, 860);
    for (let k = 0; k < 8; k++)
      m.tape('boom', k % 3, 0.5 + k * 0.065, 0.4, 1 - k * 0.045)
        .weight(0.5 + k * 0.065, 112 - k * 5, 0.45, 0.12)
        .arcs(10 + k, 5, 0.5 + k * 0.065, 0.2, 1.3, 0.45);
    return m
      .tape('crash', 1, 1.15, 1, 0.6)
      .weight(1.15, 98, 1.3, 0.3)
      .rubble(3, 40, 1.17, 1.5, 1.5, 0.45, 560)
      .done(2.1, 0.98)
      .settle(1.4, 0.5);
  },
  // the ground comes out by the roots and hangs, straining
  uproot: () =>
    new Mix(1.95, 71)
      .tape('crash', 0, 0, 0.8, 0.5)
      .weight(0, 70, 1, 0.3)
      .rubble(1, 60, 0, 1.6, 1.1, 0.55, 520)
      .hum(0.1, 1.85, 34, 150, 0.9)
      .rush(2, 60, 900, 2, 1)
      .arcs(3, 26, 0.7, 1.2, 0.5, 0.35)
      .heart(throbs(0.4, 1.95), 0.8)
      .done(1.6, 0.76),
  // all of it back into the pit at once
  slam: () =>
    snap(new Mix(3.3, 72), 1, 1.8)
      .tape('slam', 0, 0, 1, 0.52)
      .tape('crash', 0, 0, 0.9, 0.56)
      .tape('boom', 0, 0.02, 0.9, 0.58)
      .weight(0, 114, 1.5, 0.42)
      .weight(0.12, 88, 0.8, 0.3)
      .rubble(2, 70, 0.03, 1.5, 1.5, 0.6, 600)
      .arcs(3, 20, 0.05, 0.6, 1.4, 0.4)
      .done(2.2, 0.98)
      .settle(0.42, 0.5),
  // the stars are drawn in, one long breath, and the sun grows on his palm
  starve: () =>
    new Mix(3.59, 73)
      .tape('thunder', 1, 0, 0.4, 0.5)
      .mid((d) => {
        for (const [k, f] of [98, 147, 196, 294].entries())
          addSweep(d, RATE, k * 0.55, 3.59 - k * 0.55, f, f * 1.26, 0.34, 2.2, 3, 'tri');
      })
      .rush(1, 90, 2200, 2.4, 1.1)
      .drops(2, 44, 0.1, 2.6, 0.7, 0.22, 1700)
      .boil(3, 1.2, 0.8, 3)
      .shape((u) => 0.1 + 0.9 * u ** 1.7)
      .heart(throbs(1.2, 3.1), 0.8)
      .wide(4, (d, rnd) => addNoise(d, RATE, 3.2, 0.39, 1500, 160, 0.9, 'bp', 2, 0.35, 0.05, rnd))
      .done(1.5, 0.7),
  // it lands under his hand and is rolled over them
  roll: () =>
    snap(new Mix(1.32, 74), 1, 1.4)
      .tape('boom', 0, 0, 0.9, 0.55)
      .tape('slam', 0, 0, 0.8, 0.6)
      .weight(0, 108, 1.2, 0.24)
      .rubble(2, 70, 0.08, 1.2, 0.9, 0.75, 480)
      .wide(3, (d, rnd) => addNoise(d, RATE, 0.05, 1.27, 160, 420, 0.8, 'bp', 3, 0.3, 1.6, rnd, 'pink'))
      .hum(0.1, 1.22, 40, 74, 0.8)
      .done(2, 0.86),
  // the last push
  supernova: () =>
    snap(new Mix(4.6, 75), 1, 2.4)
      .tape('boom', 2, 0, 1, 0.45)
      .tape('boom', 0, 0.03, 0.9, 0.7)
      .tape('slam', 0, 0, 1, 0.52)
      .tape('thunder', 0, 0.02, 0.9, 0.6)
      .weight(0, 130, 1.6, 0.5)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0.02, 1.8, 240, 2400, 0.8, 'bp', 1.4, 0.26, 0.4, rnd))
      .rubble(3, 40, 0.1, 0.8, 1.2, 0.5, 900)
      .tape('crash', 0, 1.15, 0.7, 0.6)
      .rubble(4, 60, 1.05, 1.6, 1.4, 0.5, 520)
      .boil(5, 0.4, 0.9, 1.3)
      .done(2.3, 0.98)
      .settle(0.6, 0.9),
};
