// Layered elemental & magic SFX banks: mortar/fireball booms, crystalline frost, lightning arcs, heals and spells.
import type { BakeSpec } from './bank.ts';
import { addFmHit, addKarplus, addModal, addNoise, addSweep, type ModeSpec, polish, scatter, svfSweep } from './dsp.ts';

/** 4-layer HMLS detonation: shock transient, sweeping nonlinear gas roar, sub-bass drop and flying debris. */
export const BOOM_SPEC: BakeSpec = {
  dur: 1.35,
  variants: 4,
  seed: 0x20a1,
  bake(d, rate, rnd) {
    const p = 0.92 + rnd() * 0.16;
    // 1. instantaneous blast transient
    addNoise(d, rate, 0, 0.065, 5500, 620, 0.9, 'lp', 1.1, 0.001, 0.018, rnd, 'white');
    // 2. sub-bass pressure drop (chest weight)
    addSweep(d, rate, 0, 0.42, 118 * p, 26 * p, 0.98, 0.003, 0.16, 'sine');
    addSweep(d, rate, 0.004, 0.25, 220 * p, 58 * p, 0.42, 0.004, 0.075, 'tri');
    // 3. expanding gas turbulence + darkening roar tail
    addNoise(d, rate, 0.006, 1.05, 1650 * p, 95, 0.9, 'lp', 0.88, 0.012, 0.34, rnd, 'pink');
    addNoise(d, rate, 0.03, 1.25, 420, 58, 0.75, 'lp', 0.62, 0.04, 0.42, rnd, 'brown');
    // 4. stochastic flying gravel / shrapnel crackle
    scatter(18, 0.06, 0.75, 1.7, rnd, (at, u) => {
      const f = 900 + rnd() * 2600;
      addNoise(d, rate, at, 0.038, f, f * 0.5, 2.2, 'bp', 0.16 * (1 - u * 0.7), 0.001, 0.011, rnd, 'white');
    });
    polish(d, rate, 2.1, 0.95);
  },
};

const ICE_MODES: readonly ModeSpec[] = [
  [1480, 0.48, 0.22],
  [2190, 0.42, 0.19],
  [2845, 0.36, 0.16],
  [3790, 0.3, 0.13],
  [4910, 0.22, 0.095],
  [6420, 0.15, 0.065],
];

function bakeFrost(d: Float32Array, rate: number, rnd: () => number, heavy: boolean): void {
  const p = 0.92 + rnd() * 0.16;
  // cold wind rush sweeping bright crystalline harmonics
  addNoise(
    d,
    rate,
    0,
    heavy ? 0.82 : 0.44,
    1800,
    6200,
    1.6,
    'bp',
    heavy ? 0.52 : 0.42,
    0.012,
    heavy ? 0.24 : 0.12,
    rnd,
  );
  // sharp ice fracture snap + modal glass shatter
  addNoise(d, rate, 0, 0.055, 6500, 2200, 1.2, 'hp', 0.65, 0.001, 0.015, rnd, 'white');
  const modes: ModeSpec[] = ICE_MODES.map(([f, a, dec]) => [
    f * p * (0.97 + rnd() * 0.06),
    a,
    dec * (heavy ? 1.45 : 1),
  ]);
  addModal(d, rate, 0.002, 0.5, modes, 0.001);
  // sparkling cascading ice shard tinkles
  const grains = heavy ? 18 : 9;
  scatter(grains, 0.02, heavy ? 0.52 : 0.26, 1.35, rnd, (at, u) => {
    const f = (2200 + rnd() * 4400) * p;
    addFmHit(d, rate, at, 0.14, f, f * Math.SQRT2, 1.1, 0.15 * (1 - u * 0.65), 0.042);
  });
  if (heavy) {
    // deep glacier crack sub weight + howling sub-zero blizzard sweep
    addSweep(d, rate, 0, 0.36, 126 * p, 32 * p, 0.72, 0.003, 0.12, 'sine');
    addNoise(d, rate, 0.01, 0.62, 950, 180, 1.1, 'lp', 0.44, 0.015, 0.2, rnd, 'pink');
    addNoise(d, rate, 0.02, 0.86, 480 * p, 2500 * p, 2.2, 'bp', 0.42, 0.06, 0.24, rnd, 'pink');
    addNoise(d, rate, 0.18, 0.72, 2300 * p, 640 * p, 1.9, 'bp', 0.34, 0.04, 0.24, rnd, 'pink');
  }
  polish(d, rate, 1.2, 0.9);
}

/** Crystalline frostbite / ice shard burst. */
export const FROST_SPEC: BakeSpec = {
  dur: 0.52,
  variants: 3,
  seed: 0x20b2,
  bake: (d, rate, rnd) => bakeFrost(d, rate, rnd, false),
};

/** Heavy Frost Nova / Frost Wyrm breath shatter. */
export const FROST_HEAVY_SPEC: BakeSpec = {
  dur: 0.95,
  variants: 3,
  seed: 0x20c3,
  bake: (d, rate, rnd) => bakeFrost(d, rate, rnd, true),
};

/** Chain lightning / high-voltage electric arc: plasma crack, jagged static arcs and ozone sizzle. */
export const ZAP_SPEC: BakeSpec = {
  dur: 0.42,
  variants: 4,
  seed: 0x20d4,
  bake(d, rate, rnd) {
    const p = 0.9 + rnd() * 0.2;
    // razor plasma shock crack + tight electric thunder thump
    addNoise(d, rate, 0, 0.055, 7600, 1600, 0.9, 'hp', 0.96, 0.0005, 0.013, rnd, 'white');
    addSweep(d, rate, 0, 0.12, 145 * p, 42 * p, 0.56, 0.001, 0.032, 'sine');
    // brief chaotic high-voltage FM discharges (no tonal hum tail)
    addFmHit(d, rate, 0, 0.09, 980 * p, 2710 * p, 8.5, 0.3, 0.026, 0.02);
    addFmHit(d, rate, 0.045, 0.085, 1320 * p, 3690 * p, 7.2, 0.24, 0.024, 0.018);
    // jagged crackling static micro-arcs + high-frequency ozone sizzle
    addNoise(d, rate, 0.004, 0.26, 5400, 1900, 1.8, 'bp', 0.46, 0.002, 0.068, rnd, 'white');
    scatter(22, 0.005, 0.29, 1.55, rnd, (at, u) => {
      const f = 2600 + rnd() * 5200;
      addNoise(d, rate, at, 0.016, f, f * 0.55, 3.0, 'bp', 0.48 * (1 - u * 0.65), 0.0004, 0.0045, rnd, 'white');
    });
    polish(d, rate, 2.35, 0.92);
  },
};

const HEAL_NOTES = [587.33, 659.25, 880, 1174.66, 1318.51] as const;

/** Ethereal healing / sanctuary / skill-learn shimmer: rising pentatonic harp + warm harmonic bloom. */
export const HEAL_SPEC: BakeSpec = {
  dur: 0.95,
  variants: 3,
  seed: 0x20e5,
  bake(d, rate, rnd) {
    const shift = 0.98 + rnd() * 0.04;
    for (let i = 0; i < HEAL_NOTES.length; i++) {
      const f = HEAL_NOTES[i] * shift;
      addKarplus(d, rate, i * 0.055, 0.62, f, f, 0.992, 0.36, 0.26, rnd);
      addSweep(d, rate, i * 0.055, 0.52, f * 2, f * 2, 0.06, 0.02, 0.18, 'sine');
    }
    // gentle airy choral shimmer
    addNoise(d, rate, 0.02, 0.68, 1200, 3200, 3.2, 'bp', 0.14, 0.14, 0.22, rnd, 'pink');
    polish(d, rate, 1.0, 0.82);
  },
};

/** Fiery spell cast (Flare, Firebearer): roaring flame ignition and ember bloom. */
const CAST_FIRE_SPEC: BakeSpec = {
  dur: 0.72,
  variants: 3,
  seed: 0x20f6,
  bake(d, rate, rnd) {
    const p = 0.93 + rnd() * 0.14;
    addSweep(d, rate, 0, 0.24, 150 * p, 48 * p, 0.55, 0.012, 0.09, 'sine');
    addNoise(d, rate, 0, 0.58, 280 * p, 2600 * p, 1.4, 'bp', 0.72, 0.055, 0.17, rnd, 'pink');
    addNoise(d, rate, 0.08, 0.58, 2100 * p, 320 * p, 0.9, 'lp', 0.55, 0.025, 0.2, rnd, 'brown');
    scatter(12, 0.05, 0.45, 1.3, rnd, (at, u) => {
      addNoise(d, rate, at, 0.026, 3600, 1400, 2.2, 'bp', 0.2 * (1 - u * 0.6), 0.001, 0.008, rnd, 'white');
    });
    polish(d, rate, 1.65, 0.9);
  },
};

/** Dark necromantic cast (Raise Ghoul, Summon, Soul Stack): lowpassed dread sub-drone + spectral breath. */
const CAST_DARK_SPEC: BakeSpec = {
  dur: 0.85,
  variants: 3,
  seed: 0x2107,
  bake(d, rate, rnd) {
    const p = 0.94 + rnd() * 0.12;
    // lowpass-filtered descending minor-second dread drone (dark & hollow, zero harsh saw buzz)
    const drone = new Float32Array(d.length);
    addSweep(drone, rate, 0, 0.7, 108 * p, 56 * p, 0.78, 0.05, 0.26, 'saw');
    addSweep(drone, rate, 0.01, 0.66, 114.5 * p, 60 * p, 0.52, 0.06, 0.24, 'tri');
    svfSweep(drone, d, rate, 460, 210, 1.35, 'lp', 0.88);
    // ghostly whispered breath sweeping downward through dark throat formants
    addNoise(d, rate, 0.02, 0.74, 2100 * p, 440 * p, 3.6, 'bp', 0.48, 0.08, 0.25, rnd, 'pink');
    addNoise(d, rate, 0.04, 0.64, 920 * p, 290 * p, 4.2, 'bp', 0.38, 0.06, 0.23, rnd, 'pink');
    addModal(
      d,
      rate,
      0.01,
      0.22,
      [
        [293.66 * p, 0.55, 0.26, 0.92],
        [415.3 * p, 0.34, 0.2, 0.9],
      ],
      0.012,
    );
    polish(d, rate, 1.35, 0.88);
  },
};

/** Swift wind / shadowstep / dash cast: silky aerodynamic gale sweep + crisp tonal glint. */
const CAST_WIND_SPEC: BakeSpec = {
  dur: 0.48,
  variants: 3,
  seed: 0x2118,
  bake(d, rate, rnd) {
    const p = 0.92 + rnd() * 0.16;
    addNoise(d, rate, 0, 0.22, 420 * p, 4200 * p, 2.6, 'bp', 0.65, 0.045, 0.065, rnd, 'pink');
    addNoise(d, rate, 0.08, 0.34, 3800 * p, 620 * p, 2.0, 'bp', 0.58, 0.015, 0.11, rnd, 'pink');
    addSweep(d, rate, 0.02, 0.28, 520 * p, 1180 * p, 0.18, 0.025, 0.09, 'sine');
    polish(d, rate, 1.1, 0.86);
  },
};

/** Heroic / arcane shield & piercing power surge: resonant harmonic swell + crisp energy pulse. */
const CAST_ARCANE_SPEC: BakeSpec = {
  dur: 0.62,
  variants: 3,
  seed: 0x2129,
  bake(d, rate, rnd) {
    const p = 0.95 + rnd() * 0.1;
    addSweep(d, rate, 0, 0.22, 165 * p, 65 * p, 0.52, 0.005, 0.07, 'sine');
    addFmHit(d, rate, 0.005, 0.36, 440 * p, 880 * p, 2.8, 0.35, 0.12);
    addModal(
      d,
      rate,
      0.01,
      0.32,
      [
        [587.3 * p, 0.55, 0.18, 1.03],
        [880 * p, 0.42, 0.16, 1.02],
        [1318.5 * p, 0.28, 0.12, 1.01],
      ],
      0.008,
    );
    addNoise(d, rate, 0, 0.32, 1400, 4800, 2.2, 'bp', 0.32, 0.02, 0.1, rnd, 'pink');
    polish(d, rate, 1.25, 0.88);
  },
};

export type CastKind = 'fire' | 'dark' | 'wind' | 'arcane';

export const CAST_SPECS: Record<CastKind, BakeSpec> = {
  fire: CAST_FIRE_SPEC,
  dark: CAST_DARK_SPEC,
  wind: CAST_WIND_SPEC,
  arcane: CAST_ARCANE_SPEC,
};
