// Layered world & mechanical SFX banks: earth thump, masonry collapse, seismic slam, cathedral bell, clock, forge.
import type { BakeSpec } from './bank.ts';
import { addFmHit, addKarplus, addModal, addNoise, addSweep, type ModeSpec, polish, scatter } from './dsp.ts';

/** Heavy earth / footstep / ground impact thump with subtle varied grit. */
export const THUMP_SPEC: BakeSpec = {
  dur: 0.46,
  variants: 4,
  seed: 0x30a1,
  bake(d, rate, rnd) {
    const p = 0.9 + rnd() * 0.2;
    addSweep(d, rate, 0, 0.32, 98 * p, 30 * p, 0.92, 0.003, 0.11, 'sine');
    addSweep(d, rate, 0, 0.12, 190 * p, 62 * p, 0.32, 0.002, 0.036, 'tri');
    addNoise(d, rate, 0, 0.22, 680 * p, 140, 0.9, 'lp', 0.48, 0.003, 0.065, rnd, 'pink');
    scatter(6, 0.005, 0.09, 1.5, rnd, (at) => {
      addNoise(d, rate, at, 0.025, 1600, 500, 1.8, 'bp', 0.16, 0.001, 0.008, rnd, 'pink');
    });
    polish(d, rate, 1.35, 0.9);
  },
};

/** Building collapse / rockfall: heavy timber fracture, masonry impact and cascading rubble grains. */
export const CRASH_SPEC: BakeSpec = {
  dur: 1.55,
  variants: 3,
  seed: 0x30b2,
  bake(d, rate, rnd) {
    const p = 0.93 + rnd() * 0.14;
    // initial structural wood/stone fracture snap
    addNoise(d, rate, 0, 0.09, 3200, 620, 1.1, 'bp', 0.82, 0.002, 0.028, rnd, 'white');
    // massive ground impact body
    addSweep(d, rate, 0.015, 0.48, 108 * p, 28 * p, 0.95, 0.006, 0.18, 'sine');
    addNoise(d, rate, 0.01, 1.25, 1800, 130, 0.85, 'lp', 0.78, 0.012, 0.42, rnd, 'pink');
    // 32 tumbling stone & timber rubble impacts decaying over 1.2s
    scatter(32, 0.04, 1.18, 1.65, rnd, (at, u) => {
      const f = (380 + rnd() * 1450) * p;
      const gain = (0.28 + rnd() * 0.22) * (1 - u * 0.72);
      addModal(
        d,
        rate,
        at,
        gain * 0.55,
        [
          [f, 0.7, 0.022],
          [f * 1.62, 0.35, 0.014],
        ],
        0.001,
      );
      addNoise(d, rate, at, 0.045, f * 1.8, f * 0.6, 1.6, 'bp', gain, 0.001, 0.014, rnd, 'pink');
    });
    polish(d, rate, 1.75, 0.94);
  },
};

/** Boss seismic ground slam: earth-splitting sub drop, rock fissure crunch and shockwave blast. */
export const SLAM_SPEC: BakeSpec = {
  dur: 1.75,
  variants: 3,
  seed: 0x30c3,
  bake(d, rate, rnd) {
    const p = 0.94 + rnd() * 0.12;
    addNoise(d, rate, 0, 0.08, 4200, 480, 0.85, 'lp', 0.95, 0.002, 0.024, rnd, 'white');
    // deep seismic sub-earth drop
    addSweep(d, rate, 0, 0.65, 86 * p, 22 * p, 1.05, 0.004, 0.24, 'sine');
    addSweep(d, rate, 0.01, 1.2, 42 * p, 31 * p, 0.52, 0.02, 0.48, 'sine');
    addNoise(d, rate, 0.008, 1.5, 1950, 95, 0.9, 'lp', 0.85, 0.01, 0.48, rnd, 'pink');
    addNoise(d, rate, 0.02, 1.55, 360, 52, 0.7, 'lp', 0.55, 0.04, 0.56, rnd, 'brown');
    // cracking stone debris scatter
    scatter(22, 0.05, 0.95, 1.7, rnd, (at, u) => {
      const f = 520 + rnd() * 1900;
      addNoise(d, rate, at, 0.04, f, f * 0.45, 2.0, 'bp', 0.22 * (1 - u * 0.7), 0.001, 0.012, rnd, 'pink');
    });
    polish(d, rate, 1.95, 0.95);
  },
};

/** Authentic campanology cathedral bronze bell partials (ratios relative to prime 174.6 Hz = F3). */
const BELL_RATIOS: readonly (readonly [number, number, number])[] = [
  [0.5, 0.55, 2.3], // hum
  [1.0, 0.62, 1.75], // prime
  [1.183, 0.48, 1.45], // minor-third tierce (classic dark toll)
  [1.506, 0.32, 1.15], // fifth quint
  [2.0, 0.42, 0.92], // nominal octave
  [2.514, 0.22, 0.62], // decime
  [2.662, 0.16, 0.52], // undecime
  [3.011, 0.18, 0.42], // superquint
  [4.166, 0.12, 0.26], // double octave
];

/** Father Midnight / Epic death-knell cathedral bronze bell + heavy seismic toll. */
export const BELL_SPEC: BakeSpec = {
  dur: 2.9,
  variants: 2,
  seed: 0x30d4,
  bake(d, rate, rnd) {
    const base = 172 * (0.98 + rnd() * 0.04);
    // heavy iron clapper metallic FM impact
    addFmHit(d, rate, 0, 0.22, base * 3.1, base * 7.4, 4.5, 0.58, 0.06, 0.03);
    addNoise(d, rate, 0, 0.06, 4800, 1200, 1.1, 'bp', 0.42, 0.001, 0.015, rnd, 'white');
    // authentic paired modal partials with slight beating shimmer (+0.6..1.4 Hz)
    const modes: ModeSpec[] = [];
    for (const [ratio, amp, dec] of BELL_RATIOS) {
      const f = base * ratio;
      modes.push([f, amp, dec], [f + 0.65 + ratio * 0.25, amp * 0.42, dec * 0.92]);
    }
    addModal(d, rate, 0.002, 0.34, modes, 0.003);
    // dark ground-toll sub resonance
    addSweep(d, rate, 0, 0.72, 82, 28, 0.62, 0.008, 0.28, 'sine');
    addNoise(d, rate, 0.01, 1.35, 1100, 140, 0.8, 'lp', 0.36, 0.02, 0.45, rnd, 'pink');
    polish(d, rate, 1.35, 0.94);
  },
};

/** Father Midnight escapement clock tick: brass gear-tooth click, wooden case knock and eerie reverse-air pull. */
export const CLOCK_SPEC: BakeSpec = {
  dur: 0.34,
  variants: 3,
  seed: 0x30e5,
  bake(d, rate, rnd) {
    const p = 0.96 + rnd() * 0.08;
    // crisp brass anchor-escapement gear click
    addModal(
      d,
      rate,
      0,
      0.55,
      [
        [1820 * p, 0.65, 0.018],
        [3420 * p, 0.48, 0.012],
        [5280 * p, 0.3, 0.008],
      ],
      0.0005,
    );
    // wooden clock-case body tap
    addModal(
      d,
      rate,
      0.002,
      0.35,
      [
        [420 * p, 0.6, 0.026],
        [790 * p, 0.3, 0.018],
      ],
      0.001,
    );
    // subtle eerie reverse-like inhaled air sweep converging toward the next tick
    addNoise(d, rate, 0.03, 0.26, 480, 2900, 2.4, 'bp', 0.26, 0.14, 0.045, rnd, 'pink');
    polish(d, rate, 1.15, 0.86);
  },
};

const ANVIL_MODES: readonly ModeSpec[] = [
  [548, 0.38, 0.26],
  [1176, 0.62, 0.42],
  [1945, 0.44, 0.32],
  [2764, 0.36, 0.24],
  [3890, 0.24, 0.16],
  [5320, 0.15, 0.09],
];

function bakeForge(d: Float32Array, rate: number, rnd: () => number, milestone: boolean): void {
  const p = 0.96 + rnd() * 0.08;
  // heavy sledgehammer strike onto hot iron
  addSweep(d, rate, 0, 0.09, 260 * p, 98 * p, 0.52, 0.001, 0.028, 'sine');
  addFmHit(d, rate, 0, 0.09, 1420 * p, 3380 * p, 3.8, 0.45, 0.025);
  const tail = milestone ? 2.1 : 0.75;
  const modes: ModeSpec[] = ANVIL_MODES.map(([f, a, dec]) => [f * p, a, dec * tail]);
  addModal(d, rate, 0.001, 0.46, modes, 0.001);
  if (milestone) {
    // white-hot quench steam hiss + triumphant bright harmonic sparkle
    addNoise(d, rate, 0.08, 0.85, 5800, 1900, 1.1, 'bp', 0.34, 0.05, 0.26, rnd, 'white');
    addModal(
      d,
      rate,
      0.06,
      0.24,
      [
        [880, 0.5, 0.45],
        [1174.66, 0.45, 0.42],
        [1760, 0.35, 0.36],
      ],
      0.012,
    );
  }
  polish(d, rate, 1.35, 0.9);
}

/** Blacksmith hammer strike on steel anvil. */
export const FORGE_SPEC: BakeSpec = {
  dur: 0.68,
  variants: 3,
  seed: 0x30f6,
  bake: (d, rate, rnd) => bakeForge(d, rate, rnd, false),
};

/** Milestone forge strike with extended anvil ring, steam quench hiss and harmonic glow. */
export const FORGE_MILESTONE_SPEC: BakeSpec = {
  dur: 1.35,
  variants: 2,
  seed: 0x3107,
  bake: (d, rate, rnd) => bakeForge(d, rate, rnd, true),
};

/** Building placement: heavy timber/stone seating thud + brisk wooden mallet knock. */
export const BUILD_SPEC: BakeSpec = {
  dur: 0.46,
  variants: 3,
  seed: 0x3118,
  bake(d, rate, rnd) {
    const p = 0.94 + rnd() * 0.12;
    // solid foundation thud
    addSweep(d, rate, 0, 0.2, 118 * p, 42 * p, 0.72, 0.003, 0.065, 'sine');
    addNoise(d, rate, 0, 0.12, 850, 180, 1.0, 'lp', 0.48, 0.003, 0.036, rnd, 'pink');
    // two crisp timber mallet knocks
    for (const [at, g] of [
      [0.065, 0.55],
      [0.165, 0.44],
    ] as const) {
      addModal(
        d,
        rate,
        at,
        g,
        [
          [340 * p, 0.7, 0.028],
          [690 * p, 0.42, 0.018],
          [1240 * p, 0.24, 0.012],
        ],
        0.001,
      );
      addNoise(d, rate, at, 0.03, 2100, 720, 1.5, 'bp', g * 0.5, 0.001, 0.009, rnd, 'pink');
    }
    polish(d, rate, 1.25, 0.88);
  },
};

/** Building / tech upgrade completion: iron hammer tap + warm plucked medieval harp fifth. */
export const UPGRADE_SPEC: BakeSpec = {
  dur: 0.84,
  variants: 2,
  seed: 0x3129,
  bake(d, rate, rnd) {
    const p = 0.97 + rnd() * 0.06;
    addSweep(d, rate, 0, 0.18, 128 * p, 46 * p, 0.62, 0.003, 0.06, 'sine');
    addFmHit(d, rate, 0.008, 0.085, 1180 * p, 2650 * p, 2.2, 0.34, 0.026);
    // warm medieval harp rising fifth + octave (D4 -> A4 -> D5) with soft bronze shimmer
    addKarplus(d, rate, 0.055, 0.52, 293.66, 293.66, 0.992, 0.42, 0.42, rnd);
    addKarplus(d, rate, 0.115, 0.56, 440, 440, 0.993, 0.44, 0.44, rnd);
    addKarplus(d, rate, 0.18, 0.62, 587.33, 587.33, 0.994, 0.46, 0.48, rnd);
    addModal(
      d,
      rate,
      0.18,
      0.24,
      [
        [587.33, 0.52, 0.34],
        [880, 0.32, 0.28],
        [1174.66, 0.18, 0.22],
      ],
      0.008,
    );
    polish(d, rate, 1.15, 0.88);
  },
};
