// The rift crown matriarch's sounds: a throat the size of a gate, wet flesh, and ground that breaks under and around
// her.
import { addNoise, addSweep, scatter } from '@wc3dev/sfx';
import { Mix, RATE } from './cast-mix.ts';

const snap = (m: Mix, salt: number, amp = 1.6): Mix =>
  m.wide(salt, (d, rnd) => addNoise(d, RATE, 0, 0.1, 7000, 800, 0.8, 'lp', amp, 0.001, 0.025, rnd, 'white'));
/** Air dragged through a wet throat: a growl that rattles from `f0` to `f1` Hz. */
const throat = (m: Mix, salt: number, at: number, len: number, f0: number, f1: number, amp: number): Mix =>
  m
    .mid((d) => {
      for (const [k, part] of [1, 0.7, 0.45, 0.3, 0.2].entries())
        addSweep(d, RATE, at, len, f0 * (k + 1), f1 * (k + 1), amp * part, len * 0.35, len * 0.7, 'saw');
    })
    .wide(salt, (d, rnd) => {
      addNoise(d, RATE, at, len, f0 * 9, f1 * 9, 1.6, 'bp', amp * 1.6, len * 0.4, len * 0.6, rnd, 'pink');
      scatter(Math.round(len * 42), at, len, 1, rnd, (t) => {
        addNoise(d, RATE, t, 0.03, 420 + rnd() * 500, 200, 2, 'bp', amp * 1.5, 0.001, 0.009, rnd, 'pink');
      });
    });
/** Something wet torn or squeezed. */
const wet = (m: Mix, salt: number, at: number, len: number, amp: number): Mix =>
  m.spray(salt, at, len, 1300, 380, amp, 0.02, len * 0.4).drops(salt + 1, 18, at, len, 1.2, amp * 0.5, 210);

export const MATRIARCH_MIXES: Readonly<Record<string, () => Mix>> = {
  snarl: () =>
    throat(new Mix(0.8, 81), 1, 0, 0.8, 42, 74, 0.5)
      .shape((u) => 0.1 + 0.9 * u * u)
      .done(1.6, 0.6),
  chomp: () =>
    wet(snap(new Mix(1.7, 82), 1, 1.8), 2, 0.02, 0.5, 1.2)
      .tape('slam', 0, 0, 0.9, 0.66)
      .tape('boom', 1, 0, 0.5, 0.8)
      .weight(0, 104, 1.2, 0.2)
      .rubble(4, 16, 0.05, 0.6, 1.4, 0.4, 620)
      .done(2, 0.92)
      .settle(0.22, 0.28),
  coil: () =>
    new Mix(0.86, 83)
      .rush(1, 60, 620, 3, 0.9)
      .rubble(2, 14, 0.1, 0.7, 0.6, 0.25, 900)
      .shape((u) => 0.05 + 0.95 * u ** 3)
      .done(1.4, 0.55),
  lash: () =>
    snap(new Mix(1.9, 84), 1, 1.3)
      .tape('slam', 0, 0.02, 0.8, 0.7)
      .tape('cast:wind', 0, 0, 0.5, 0.7)
      .weight(0.02, 92, 1, 0.2)
      .rubble(2, 44, 0, 0.9, 1.2, 0.6, 700)
      .done(1.8, 0.88)
      .settle(0.3, 0.3),
  retch: () =>
    wet(throat(new Mix(0.94, 85), 1, 0, 0.94, 36, 58, 0.45), 3, 0.35, 0.55, 0.7)
      .shape((u) => 0.15 + 0.85 * u)
      .done(1.6, 0.6),
  gush: () =>
    wet(throat(new Mix(0.8, 86), 1, 0, 0.4, 88, 52, 0.4), 3, 0, 0.6, 1.5)
      .weight(0, 90, 0.6, 0.1)
      .done(1.7, 0.72)
      .settle(0.2, 0.2),
  splash: () =>
    wet(snap(new Mix(2, 87), 1, 0.7), 2, 0, 0.7, 1.4)
      .weight(0, 96, 0.8, 0.12)
      .wide(4, (d, rnd) => addNoise(d, RATE, 0.1, 1.8, 5400, 3800, 0.8, 'bp', 0.5, 0.2, 0.7, rnd, 'white'))
      .done(1.5, 0.7),
  draught: () =>
    new Mix(2.15, 88)
      .tape('cast:wind', 0, 0, 0.6, 0.55)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 2.15, 260, 1500, 1.1, 'bp', 2.6, 0.3, 3, rnd, 'pink'))
      .mid((d) => addSweep(d, RATE, 0, 2.15, 48, 82, 0.5, 0.3, 3, 'tri'))
      .rubble(3, 40, 0.1, 1.9, 0.8, 0.3, 900)
      // six gulps of it
      .shape((u) => 0.6 + 0.4 * Math.sin(((u * 2.15 - 0.1) / 0.4) * Math.PI * 2))
      .done(1.6, 0.75),
  sink: () =>
    throat(new Mix(0.72, 89), 1, 0, 0.72, 64, 40, 0.4)
      .rush(2, 90, 700, 2, 0.9)
      .shape((u) => 0.1 + 0.9 * u * u)
      .done(1.5, 0.6),
  plunge: () =>
    snap(new Mix(2, 90), 1)
      .tape('slam', 0, 0, 1, 0.58)
      .weight(0, 88, 1.3, 0.26)
      .rubble(2, 60, 0.02, 1.5, 1.1, 0.6, 560)
      .done(2, 0.9)
      .settle(0.6, 0.4),
  ridge: () =>
    new Mix(1.3, 91)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 1.3, 90, 170, 0.8, 'lp', 3, 0.5, 2, rnd, 'pink'))
      .rubble(2, 70, 0, 1.25, 0.8, 0.45, 600)
      .shape((u) => 0.35 + 0.65 * u)
      .done(1.7, 0.75),
  breach: () =>
    throat(snap(new Mix(2.8, 92), 1, 2), 5, 0.05, 1.1, 96, 58, 0.45)
      .tape('boom', 0, 0, 1, 0.55)
      .tape('slam', 0, 0, 1, 0.6)
      .weight(0, 110, 1.5, 0.32)
      .rubble(2, 90, 0.02, 1.8, 1.2, 0.7, 520)
      .done(2.2, 0.96)
      .settle(0.6, 0.5),
  fall: () =>
    snap(new Mix(2.2, 93), 1)
      .tape('boom', 1, 0, 0.8, 0.5)
      .weight(0, 78, 1.6, 0.3)
      .rubble(2, 50, 0.02, 1.2, 1.3, 0.6, 480)
      .done(2.1, 0.94)
      .settle(0.35, 0.4),
  rear: () =>
    throat(new Mix(1.08, 94), 1, 0, 1.08, 34, 82, 0.5)
      .rush(2, 70, 900, 1.6, 1)
      .shape((u) => 0.08 + 0.92 * u * u)
      .done(1.7, 0.68),
  // the ground cracks, stands up, strains, and for a breath there is nothing
  sunder: () =>
    snap(new Mix(1.9, 95), 1)
      .tape('slam', 0, 0, 0.9, 0.55)
      .weight(0, 84, 1.2, 0.2)
      .rubble(2, 110, 0.05, 1.45, 0.85, 0.65, 480)
      .wide(3, (d, rnd) => {
        addNoise(d, RATE, 0.3, 1.5, 70, 260, 0.8, 'lp', 3, 1, 2, rnd, 'pink');
        addNoise(d, RATE, 0.9, 0.9, 300, 1900, 1.2, 'bp', 1.7, 0.75, 1, rnd, 'pink');
      })
      .mid((d) => addSweep(d, RATE, 0.4, 1.4, 31, 58, 0.8, 1, 2, 'tri'))
      .shape((u) => (u < 0.92 ? 0.75 + 0.25 * u : Math.max(0, 1 - (u - 0.92) * 25)))
      .done(1.9, 0.86),
  maw: () =>
    wet(snap(new Mix(3.2, 96), 1, 2.4), 6, 0.04, 0.8, 1.1)
      .tape('boom', 0, 0, 1.2, 0.45)
      .tape('slam', 0, 0, 1.2, 0.5)
      .tape('thunder', 0, 0.02, 0.5, 0.5)
      .weight(0, 118, 1.9, 0.42)
      .rubble(2, 120, 0.02, 2, 1.3, 0.8, 440)
      .done(2.4, 0.98)
      .settle(0.4, 0.55),
  gnash: () =>
    wet(new Mix(0.6, 97), 1, 0, 0.4, 0.9)
      .tape('slam', 0, 0, 0.5, 0.8)
      .rubble(3, 20, 0, 0.35, 1, 0.5, 520)
      .weight(0, 80, 0.8, 0.1)
      .done(1.8, 0.75),
  gulp: () =>
    wet(throat(new Mix(1, 98), 1, 0, 0.7, 70, 30, 0.35), 2, 0.1, 0.7, 0.9)
      .rubble(4, 24, 0, 0.6, 1, 0.35, 520)
      .done(1.6, 0.7),
  howl: () =>
    throat(throat(new Mix(2.4, 99), 1, 0, 1.8, 150, 66, 0.5), 4, 0.03, 1.7, 226, 92, 0.32)
      .tape('roar', 0, 0, 0.8, 0.6)
      .weight(0, 86, 1, 0.3)
      .rubble(6, 40, 0, 1.1, 1, 0.4, 620)
      .done(2, 0.94)
      .settle(1.2, 0.35),
  heave: () =>
    snap(new Mix(1, 100), 1, 0.8)
      .tape('slam', 0, 0, 0.7, 0.75)
      .weight(0, 90, 0.9, 0.12)
      .rubble(2, 30, 0, 0.7, 1.2, 0.5, 600)
      .done(1.8, 0.8)
      .settle(0.2, 0.25),
};
