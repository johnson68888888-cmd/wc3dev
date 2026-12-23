// The mountain lord's cast sounds: recordings pitched down, tearing rock and boiling melt.
import { addNoise, addSweep } from '@wc3dev/sfx';
import { Mix, RATE, throbs } from './cast-mix.ts';

export const LORD_MIXES: Readonly<Record<string, () => Mix>> = {
  // the fist goes up: the ground groans and cracks faster and faster, then the arm whips down
  heave: () =>
    new Mix(1.56, 1)
      .tape('cast:fire', 0, 0.45, 0.5, 0.62)
      .rush(1, 70, 240, 3.2, 0.8)
      .rubble(2, 34, 0.1, 1.35, 0.5, 0.75, 620)
      .shape((u) => 0.12 + 0.88 * u * u)
      .wide(3, (d, rnd) => addNoise(d, RATE, 1.34, 0.22, 300, 2400, 1.2, 'bp', 1.5, 0.2, 0.05, rnd))
      .done(1.5, 0.62),
  // the fist lands and the ground tears open away from him
  rift: () =>
    new Mix(3, 2)
      .tape('slam', 0, 0, 0.9, 0.86)
      .tape('boom', 0, 0, 0.8, 0.72)
      .tape('crash', 0, 0.05, 0.75, 0.8)
      .tape('splatFire', 0, 0.2, 0.6, 0.7)
      .weight(0, 96, 1.1, 0.26)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0.02, 0.6, 420, 3000, 1.1, 'bp', 1.2, 0.2, 0.1, rnd))
      .rubble(2, 30, 0.02, 0.36, 1, 0.8, 1100)
      .rubble(3, 26, 0.45, 1.3, 1.5, 0.35, 520)
      .boil(4, 0.25, 0.7, 0.7)
      .done(1.9, 0.95)
      .settle(0.38, 0.42),
  // three stones swell in the sky
  call: () =>
    new Mix(1.39, 3)
      .tape('thunder', 1, 0, 0.9, 0.62)
      .tape('cast:fire', 0, 0.2, 0.7, 0.55)
      .rush(1, 90, 700, 3, 0.8)
      .rubble(2, 18, 0.2, 1.1, 0.6, 0.4, 480)
      .shape((u) => 0.15 + 0.85 * u ** 1.6)
      .heart(throbs(0, 1.39), 0.8)
      .done(1.6, 0.72),
  // his hand comes down and they fall
  plunge: () =>
    new Mix(0.4, 4)
      .rush(1, 2600, 260, 2.4, 2)
      .rush(2, 900, 120, 2.4, 0.9)
      .mid((d) => addSweep(d, RATE, 0, 0.4, 900, 170, 0.22, 0.2, 0.3, 'tri'))
      .done(1.4, 0.8),
  // three landings, 41 ms apart
  stones: () => {
    const m = new Mix(3.4, 5);
    [0, 0.041, 0.083].forEach((t, i) => {
      m.tape('boom', i, t, 0.85, 0.66 - i * 0.05).weight(t, 100 - i * 12, 0.75, 0.24);
    });
    return m
      .tape('slam', 0, 0.02, 0.8, 0.75)
      .tape('crash', 1, 0.09, 0.8, 0.72)
      .tape('splatFire', 1, 0.16, 0.8, 0.6)
      .rubble(2, 44, 0.12, 1.7, 1.6, 0.45, 640)
      .boil(3, 0.2, 0.8, 0.85)
      .done(2, 0.97)
      .settle(0.3, 0.5);
  },
  // the light of the whole field is dragged into his chest
  inhale: () =>
    new Mix(1.35, 6)
      .tape('boom', 1, 1.35 - 2.086 / 1.1, 0.8, 1.1, true)
      .tape('cast:wind', 0, 0.1, 0.4, 0.7)
      .rush(1, 160, 3400, 2.6, 1.6)
      .rush(2, 60, 190, 2.6, 0.8)
      .rubble(3, 26, 0.3, 1, 0.5, 0.35, 900)
      .shape((u) => 0.08 + 0.92 * u * u)
      .heart(throbs(0.2, 1.35), 0.85)
      .done(1.6, 0.74),
  // and let go
  burst: () =>
    new Mix(3.6, 7)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.12, 7000, 900, 0.8, 'lp', 1.6, 0.001, 0.025, rnd, 'white'))
      .tape('boom', 2, 0, 1, 0.55)
      .tape('boom', 0, 0.03, 0.8, 0.8)
      .tape('slam', 0, 0, 0.9, 0.68)
      .tape('thunder', 0, 0, 0.8, 0.75)
      .weight(0, 118, 1.3, 0.38)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0.02, 1.4, 260, 2200, 0.8, 'bp', 1.1, 0.24, 0.3, rnd))
      .rubble(3, 36, 0.06, 0.9, 1.2, 0.5, 900)
      .boil(4, 0.2, 0.9, 0.9)
      .done(2.2, 0.98)
      .settle(0.35, 0.6),
  // everything thrown up comes down together
  drop: () =>
    new Mix(2.4, 8)
      .tape('crash', 0, 0, 0.9, 0.66)
      .tape('slam', 0, 0, 0.7, 0.8)
      .tape('splatFire', 0, 0.06, 0.6, 0.6)
      .weight(0, 82, 0.9, 0.22)
      .rubble(1, 48, 0, 1.2, 1.5, 0.6, 560)
      .boil(2, 0.1, 0.5, 0.6)
      .done(1.8, 0.85)
      .settle(0.18, 0.34),
};
