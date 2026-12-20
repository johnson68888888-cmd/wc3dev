// Baked granular Foley footfalls per ground surface: dirt gravel, snow crust, wet mud/puddle, stone heel tap.
import type { BakeSpec } from './bank.ts';
import { addModal, addNoise, addSweep, polish, scatter } from './dsp.ts';
import type { Surface } from './sfx-data.ts';

function bakeDirt(d: Float32Array, rate: number, rnd: () => number): void {
  const p = 0.9 + rnd() * 0.2;
  addSweep(d, rate, 0, 0.085, 96 * p, 40 * p, 0.48, 0.004, 0.028, 'sine');
  addNoise(d, rate, 0, 0.12, 680 * p, 190, 0.9, 'lp', 0.45, 0.008, 0.036, rnd, 'pink');
  scatter(8, 0.008, 0.1, 1.3, rnd, (at, u) => {
    const f = (850 + rnd() * 1900) * p;
    addNoise(d, rate, at, 0.024, f, f * 0.55, 2.0, 'bp', 0.22 * (1 - u * 0.5), 0.001, 0.007, rnd, 'pink');
  });
  polish(d, rate, 1.1, 0.78);
}

function bakeSnow(d: Float32Array, rate: number, rnd: () => number): void {
  const p = 0.92 + rnd() * 0.16;
  addSweep(d, rate, 0, 0.09, 118 * p, 54 * p, 0.28, 0.008, 0.03, 'sine');
  addNoise(d, rate, 0, 0.15, 520, 180, 0.85, 'lp', 0.34, 0.012, 0.045, rnd, 'pink');
  // crystalline ice-crust compression snaps
  scatter(14, 0.005, 0.135, 1.1, rnd, (at, u) => {
    const f = (2100 + rnd() * 3400) * p;
    addNoise(d, rate, at, 0.022, f, f * 0.65, 2.4, 'bp', 0.24 * (1 - u * 0.45), 0.001, 0.006, rnd, 'white');
  });
  polish(d, rate, 1.05, 0.74);
}

function bakeWet(d: Float32Array, rate: number, rnd: () => number): void {
  const p = 0.9 + rnd() * 0.2;
  addSweep(d, rate, 0, 0.09, 86 * p, 36 * p, 0.42, 0.004, 0.028, 'sine');
  addNoise(d, rate, 0, 0.14, 1050 * p, 260, 1.1, 'lp', 0.42, 0.006, 0.042, rnd, 'pink');
  // squelching rising water bubbles + bright splash droplets
  scatter(7, 0.012, 0.15, 1.25, rnd, (at, u) => {
    const f = (340 + rnd() * 680) * p;
    addSweep(d, rate, at, 0.032, f, f * 1.95, 0.18 * (1 - u * 0.55), 0.002, 0.01, 'sine');
  });
  addNoise(d, rate, 0.022, 0.13, 5200, 2600, 1.3, 'hp', 0.24, 0.008, 0.038, rnd, 'white');
  polish(d, rate, 1.1, 0.78);
}

function bakeStone(d: Float32Array, rate: number, rnd: () => number): void {
  const p = 0.92 + rnd() * 0.16;
  // hard-sole heel strike modal resonance + crisp toe grit scuff
  addModal(
    d,
    rate,
    0,
    0.58,
    [
      [255 * p, 0.65, 0.022],
      [710 * p, 0.52, 0.016],
      [1720 * p, 0.36, 0.011],
      [3250 * p, 0.22, 0.008],
    ],
    0.0005,
  );
  addNoise(d, rate, 0.002, 0.055, 2900 * p, 1100 * p, 1.8, 'bp', 0.38, 0.001, 0.015, rnd, 'pink');
  addNoise(d, rate, 0.035, 0.05, 3600 * p, 1800 * p, 1.6, 'bp', 0.16, 0.004, 0.014, rnd, 'white');
  polish(d, rate, 1.15, 0.8);
}

export const STEP_SPECS: Record<Surface, BakeSpec> = {
  dirt: { dur: 0.18, variants: 4, seed: 0x60a1, bake: bakeDirt },
  snow: { dur: 0.21, variants: 4, seed: 0x60b2, bake: bakeSnow },
  wet: { dur: 0.23, variants: 4, seed: 0x60c3, bake: bakeWet },
  stone: { dur: 0.14, variants: 4, seed: 0x60d4, bake: bakeStone },
};
