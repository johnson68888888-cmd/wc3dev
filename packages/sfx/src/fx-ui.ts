// UI, economy, loot quality tiers and musical fanfare SFX banks (alerts, coins, drops, victory/defeat, day/night).
import type { BakeSpec } from './bank.ts';
import { addFmHit, addKarplus, addModal, addNoise, addSweep, type ModeSpec, polish } from './dsp.ts';

/** Under-attack tactical alert: urgent medieval double war-drum pulse + muted resonant bronze warning chime. */
export const ALERT_SPEC: BakeSpec = {
  dur: 0.58,
  variants: 2,
  seed: 0x50a1,
  bake(d, rate, rnd) {
    // double war-drum knock + crisp bronze warning intervals (D5 -> A5)
    for (const [at, f] of [
      [0, 587.33],
      [0.145, 783.99],
    ] as const) {
      addSweep(d, rate, at, 0.11, 145, 58, 0.42, 0.002, 0.036, 'sine');
      addFmHit(d, rate, at, 0.24, f, f * 2.01, 1.4, 0.34, 0.085, 0.03);
      addModal(
        d,
        rate,
        at,
        0.38,
        [
          [f, 0.72, 0.13],
          [f * 2.0, 0.28, 0.08],
          [f * 2.756, 0.14, 0.05],
        ],
        0.002,
      );
    }
    addNoise(d, rate, 0, 0.03, 2400, 900, 1.4, 'bp', 0.14, 0.001, 0.009, rnd, 'pink');
    polish(d, rate, 1.15, 0.86);
  },
};

/** Refused command: tactile, non-annoying double hollow damped wooden knock. */
export const DENY_SPEC: BakeSpec = {
  dur: 0.24,
  variants: 2,
  seed: 0x50b2,
  bake(d, rate, rnd) {
    const p = 0.96 + rnd() * 0.08;
    addModal(
      d,
      rate,
      0,
      0.58,
      [
        [285 * p, 0.72, 0.034],
        [520 * p, 0.34, 0.02],
      ],
      0.001,
    );
    addModal(
      d,
      rate,
      0.072,
      0.48,
      [
        [215 * p, 0.75, 0.044],
        [395 * p, 0.28, 0.022],
      ],
      0.001,
    );
    addNoise(d, rate, 0, 0.025, 1100, 420, 1.6, 'bp', 0.22, 0.001, 0.008, rnd, 'pink');
    polish(d, rate, 1.1, 0.82);
  },
};

const COIN_MODES: readonly ModeSpec[] = [
  [2780, 0.52, 0.095],
  [4190, 0.44, 0.075],
  [5890, 0.32, 0.055],
  [7420, 0.18, 0.035],
];

/** Gold trade / sale / treasure cache: 3 staggered bouncing metallic gold coin clinks. */
export const COIN_SPEC: BakeSpec = {
  dur: 0.48,
  variants: 3,
  seed: 0x50c3,
  bake(d, rate, rnd) {
    const bounces = [
      [0, 0.52, 1.0],
      [0.068 + rnd() * 0.015, 0.42, 1.08],
      [0.145 + rnd() * 0.02, 0.3, 0.95],
    ] as const;
    for (const [at, g, pitch] of bounces) {
      const scaled: ModeSpec[] = COIN_MODES.map(([f, a, dec]) => [f * pitch, a, dec]);
      addModal(d, rate, at, g, scaled, 0.0005);
      addNoise(d, rate, at, 0.014, 6400, 3200, 1.4, 'hp', g * 0.25, 0.0005, 0.004, rnd, 'white');
    }
    polish(d, rate, 1.0, 0.84);
  },
};

function addHighLoot(d: Float32Array, rate: number, rnd: () => number, tier: number): void {
  if (tier >= 3) {
    // epic resonant crystal-bronze chord
    addSweep(d, rate, 0, 0.28, 146.8, 73.4, 0.45, 0.006, 0.12, 'sine');
    addKarplus(d, rate, 0.06, 0.65, 587.33, 587.33, 0.994, 0.4, 0.36, rnd);
    addKarplus(d, rate, 0.12, 0.65, 880, 880, 0.994, 0.4, 0.32, rnd);
    addKarplus(d, rate, 0.18, 0.7, 1318.51, 1318.51, 0.994, 0.4, 0.28, rnd);
  }
  if (tier < 4) return;
  // legendary orange drop: iconic booming bronze gong + glowing heaven shimmer
  addFmHit(d, rate, 0.004, 0.55, 293.66, 612, 3.2, 0.52, 0.28, 0.12);
  addModal(
    d,
    rate,
    0.02,
    0.42,
    [
      [293.66, 0.58, 0.95],
      [587.33, 0.48, 0.82],
      [880, 0.42, 0.72],
      [1174.66, 0.36, 0.65],
      [1479.98, 0.3, 0.58],
    ],
    0.006,
  );
  addNoise(d, rate, 0.02, 0.85, 2600, 6500, 1.8, 'bp', 0.22, 0.12, 0.32, rnd, 'pink');
}

function bakeLoot(d: Float32Array, rate: number, rnd: () => number, tier: number): void {
  const p = 0.96 + rnd() * 0.08;
  // ground clink base
  addModal(
    d,
    rate,
    0,
    0.42,
    [
      [1640 * p, 0.55, 0.05],
      [2950 * p, 0.42, 0.038],
      [4420 * p, 0.25, 0.026],
    ],
    0.0005,
  );
  if (tier >= 1) addKarplus(d, rate, 0.015, 0.35, 880 * p, 880 * p, 0.99, 0.45, 0.34, rnd);
  if (tier >= 2) {
    // rare silver ascending chime
    addModal(
      d,
      rate,
      0.03,
      0.34,
      [
        [1174.66, 0.55, 0.28],
        [1760, 0.38, 0.24],
      ],
      0.003,
    );
  }
  addHighLoot(d, rate, rnd, tier);
  polish(d, rate, tier >= 4 ? 1.3 : 1.05, tier >= 3 ? 0.9 : 0.82);
}

/** Five escalating loot quality tiers (0 common .. 4 legendary orange). */
export const LOOT_SPECS: readonly BakeSpec[] = [0, 1, 2, 3, 4].map((tier) => ({
  dur: tier >= 4 ? 1.55 : tier >= 3 ? 0.95 : tier >= 2 ? 0.6 : 0.36,
  variants: tier >= 3 ? 2 : 3,
  seed: 0x5100 + tier * 19,
  bake: (d, rate, rnd) => bakeLoot(d, rate, rnd, tier),
}));

export type FanfareKind = 'level' | 'capture' | 'victory' | 'defeat' | 'dawn' | 'night';

function bakeChord(
  d: Float32Array,
  rate: number,
  rnd: () => number,
  notes: readonly number[],
  stepS: number,
  durS: number,
  amp: number,
): void {
  for (let i = 0; i < notes.length; i++) {
    const f = notes[i];
    addKarplus(d, rate, i * stepS, durS, f, f, 0.994, 0.38, amp, rnd);
    addModal(
      d,
      rate,
      i * stepS,
      amp * 0.55,
      [
        [f, 0.6, durS * 0.42],
        [f * 2, 0.22, durS * 0.28],
      ],
      0.008,
    );
  }
}

/** Musical medieval game-state cues: level-up, capture, victory, defeat, dawn and nightfall. */
export const FANFARE_SPECS: Record<FanfareKind, BakeSpec> = {
  level: {
    dur: 1.15,
    variants: 2,
    seed: 0x5201,
    bake(d, rate, rnd) {
      bakeChord(d, rate, rnd, [293.66, 440, 587.33, 739.99, 880], 0.065, 0.72, 0.32);
      addSweep(d, rate, 0, 0.3, 146.83, 146.83, 0.26, 0.02, 0.16, 'sine');
      polish(d, rate, 1.15, 0.88);
    },
  },
  capture: {
    dur: 1.2,
    variants: 2,
    seed: 0x5202,
    bake(d, rate, rnd) {
      addSweep(d, rate, 0, 0.22, 130, 52, 0.45, 0.004, 0.08, 'sine');
      bakeChord(d, rate, rnd, [293.66, 440, 587.33, 880], 0.08, 0.8, 0.34);
      polish(d, rate, 1.2, 0.88);
    },
  },
  victory: {
    dur: 2.2,
    variants: 1,
    seed: 0x5203,
    bake(d, rate, rnd) {
      // heroic D major triumphant brass + harp resolution
      addSweep(d, rate, 0, 0.35, 110, 48, 0.5, 0.006, 0.14, 'sine');
      bakeChord(d, rate, rnd, [293.66, 369.99, 440, 587.33, 739.99, 1174.66], 0.11, 1.35, 0.3);
      addModal(
        d,
        rate,
        0.45,
        0.32,
        [
          [293.66, 0.55, 1.1],
          [440, 0.45, 1.0],
          [587.33, 0.48, 0.95],
          [739.99, 0.36, 0.88],
        ],
        0.04,
      );
      polish(d, rate, 1.2, 0.92);
    },
  },
  defeat: {
    dur: 2.3,
    variants: 1,
    seed: 0x5204,
    bake(d, rate, rnd) {
      // somber D minor descending funeral bell
      addFmHit(d, rate, 0, 0.45, 293.66, 610, 2.6, 0.38, 0.22);
      bakeChord(d, rate, rnd, [349.23, 329.63, 293.66, 220], 0.28, 1.15, 0.32);
      addSweep(d, rate, 0.1, 1.7, 73.42, 55, 0.46, 0.08, 0.72, 'sine');
      polish(d, rate, 1.25, 0.9);
    },
  },
  dawn: {
    dur: 1.75,
    variants: 1,
    seed: 0x5205,
    bake(d, rate, rnd) {
      // warm sunrise D-major9 harp arpeggio + airy morning breeze
      bakeChord(d, rate, rnd, [293.66, 440, 587.33, 659.25, 739.99, 1174.66], 0.095, 1.05, 0.26);
      addNoise(d, rate, 0.05, 1.3, 900, 2800, 2.2, 'bp', 0.14, 0.35, 0.45, rnd, 'pink');
      polish(d, rate, 1.0, 0.84);
    },
  },
  night: {
    dur: 1.95,
    variants: 1,
    seed: 0x5206,
    bake(d, rate, rnd) {
      // ominous nightfall low gong + eerie D-Eb phrygian chill
      addFmHit(d, rate, 0, 0.55, 146.83, 312, 3.4, 0.48, 0.28, 0.14);
      addModal(
        d,
        rate,
        0.02,
        0.38,
        [
          [73.42, 0.65, 1.25],
          [146.83, 0.55, 1.1],
          [155.56, 0.28, 0.95], // phrygian b2 tension
          [220, 0.32, 0.85],
        ],
        0.015,
      );
      addNoise(d, rate, 0.05, 1.5, 1600, 320, 2.4, 'bp', 0.24, 0.22, 0.55, rnd, 'pink');
      polish(d, rate, 1.35, 0.9);
    },
  },
};
