// Layered physical-modeling combat SFX banks: bow, ballista, rifle crack, steel slash, impacts, visceral bursts.
import type { BakeSpec } from './bank.ts';
import { addFmHit, addKarplus, addModal, addNoise, addSweep, type ModeSpec, polish, scatter } from './dsp.ts';

/** Recurve bow release: taut Karplus-Strong string twang, wood limb body and fletched arrow zip. */
export const BOW_SPEC: BakeSpec = {
  dur: 0.36,
  variants: 4,
  seed: 0x10a1,
  bake(d, rate, rnd) {
    const pitch = 0.92 + rnd() * 0.18;
    // leather glove release snap + warm wooden bow-limb resonance
    addNoise(d, rate, 0, 0.032, 3100, 1100, 1.4, 'bp', 0.38, 0.001, 0.01, rnd, 'white');
    addSweep(d, rate, 0, 0.068, 250 * pitch, 96 * pitch, 0.44, 0.001, 0.022, 'tri');
    addModal(
      d,
      rate,
      0.001,
      0.34,
      [
        [320 * pitch, 0.65, 0.038],
        [710 * pitch, 0.32, 0.024],
      ],
      0.001,
    );
    // physical plucked bowstring dropping in tension as the limbs unflex
    addKarplus(d, rate, 0.002, 0.22, 225 * pitch, 142 * pitch, 0.976, 0.48, 0.78, rnd);
    // fletched arrow aerodynamic whoosh cutting the air
    addNoise(d, rate, 0.012, 0.26, 980 * pitch, 3300 * pitch, 2.0, 'bp', 0.48, 0.018, 0.072, rnd, 'pink');
    addNoise(d, rate, 0.04, 0.19, 4400, 1700, 1.2, 'bp', 0.22, 0.016, 0.055, rnd, 'white');
    polish(d, rate, 1.28, 0.88);
  },
};

/** Heavy siege ballista: low-tension torsion cord thwong, oak frame recoil and heavy bolt rip. */
export const BALLISTA_SPEC: BakeSpec = {
  dur: 0.52,
  variants: 3,
  seed: 0x10b2,
  bake(d, rate, rnd) {
    const pitch = 0.94 + rnd() * 0.12;
    // heavy oak frame recoil thump + metal ratchet release click
    addSweep(d, rate, 0, 0.16, 145 * pitch, 46 * pitch, 0.72, 0.002, 0.055, 'sine');
    addFmHit(d, rate, 0, 0.05, 620 * pitch, 1480, 2.4, 0.25, 0.015);
    // heavy sinew torsion cord waveguide
    addKarplus(d, rate, 0.004, 0.36, 108 * pitch, 72 * pitch, 0.986, 0.42, 0.85, rnd);
    // thick air-ripping bolt whistle
    addNoise(d, rate, 0.012, 0.34, 650 * pitch, 2400 * pitch, 1.8, 'bp', 0.52, 0.022, 0.09, rnd, 'pink');
    addNoise(d, rate, 0.05, 0.28, 3000, 950, 1.1, 'lp', 0.26, 0.02, 0.095, rnd, 'pink');
    polish(d, rate, 1.35, 0.92);
  },
};

/** Sniper / musket rifle shot: mechanical bolt snap, supersonic Friedlander crack, gunpowder punch and slapback. */
export const CRACK_SPEC: BakeSpec = {
  dur: 0.72,
  variants: 4,
  seed: 0x10c3,
  bake(d, rate, rnd) {
    const p = 0.94 + rnd() * 0.12;
    // 1. crisp mechanical striker / metallic breech transient
    addFmHit(d, rate, 0, 0.028, 1950 * p, 4320, 3.2, 0.32, 0.008);
    // 2. supersonic shockwave blast (steep instantaneous transient)
    addNoise(d, rate, 0.001, 0.075, 6800, 750, 0.9, 'lp', 1.15, 0.0005, 0.016, rnd, 'white');
    // 3. saturated gunpowder chest punch + barrel resonance
    addSweep(d, rate, 0.001, 0.15, 165 * p, 36 * p, 0.82, 0.001, 0.042, 'sine');
    addNoise(d, rate, 0.004, 0.24, 2400, 260, 0.85, 'lp', 0.78, 0.002, 0.058, rnd, 'pink');
    // 4. outdoor ridge slapback reflections (characteristic distant rifle bark)
    addNoise(d, rate, 0.078, 0.32, 1650, 380, 1.1, 'bp', 0.26, 0.01, 0.095, rnd, 'pink');
    addNoise(d, rate, 0.175, 0.42, 980, 220, 0.9, 'lp', 0.16, 0.018, 0.14, rnd, 'pink');
    polish(d, rate, 2.2, 0.94);
  },
};

const BLADE_MODES: readonly ModeSpec[] = [
  [1720, 0.4, 0.068, 0.97],
  [2760, 0.28, 0.054, 0.98],
  [4120, 0.14, 0.036, 0.99],
  [5600, 0.08, 0.024, 1],
];

/** Steel sword slash / blade cleave: fast aerodynamic blade whoosh + resonant steel edge ring. */
export const SLASH_SPEC: BakeSpec = {
  dur: 0.34,
  variants: 4,
  seed: 0x10d4,
  bake(d, rate, rnd) {
    const p = 0.88 + rnd() * 0.24;
    // accelerating aerodynamic blade whoosh (low -> bright peak -> trailing fall)
    addNoise(d, rate, 0, 0.14, 420 * p, 2900 * p, 2.1, 'bp', 0.72, 0.03, 0.044, rnd, 'pink');
    addNoise(d, rate, 0.052, 0.21, 2800 * p, 640 * p, 1.8, 'bp', 0.64, 0.01, 0.058, rnd, 'pink');
    // subtle steel edge sheen on apex
    const scaled: ModeSpec[] = BLADE_MODES.map(([f, a, dec, b]) => [f * p, a, dec, b]);
    addModal(d, rate, 0.022, 0.2, scaled, 0.008);
    // light low-mid air displacement body
    addSweep(d, rate, 0.01, 0.11, 210 * p, 82 * p, 0.26, 0.015, 0.038, 'tri');
    polish(d, rate, 1.25, 0.88);
  },
};

/** Visceral flesh / melee impact: meaty low-mid body thud + crisp organic slap transient. */
export const HIT_SPEC: BakeSpec = {
  dur: 0.2,
  variants: 4,
  seed: 0x10e5,
  bake(d, rate, rnd) {
    const p = 0.86 + rnd() * 0.28;
    // crisp impact transient snap
    addNoise(d, rate, 0, 0.045, 2900 * p, 680 * p, 1.5, 'bp', 0.58, 0.001, 0.012, rnd, 'white');
    // meaty low-mid flesh thud
    addSweep(d, rate, 0, 0.12, 165 * p, 54 * p, 0.78, 0.002, 0.032, 'sine');
    addNoise(d, rate, 0.005, 0.095, 920 * p, 240 * p, 1.2, 'lp', 0.45, 0.003, 0.028, rnd, 'pink');
    polish(d, rate, 1.5, 0.84);
  },
};

/** Critical strike: heavy bone/armor crunch, dry steel bite and tight sub-bass punch. */
export const CRIT_SPEC: BakeSpec = {
  dur: 0.34,
  variants: 3,
  seed: 0x10f6,
  bake(d, rate, rnd) {
    const p = 0.93 + rnd() * 0.14;
    // razor armor-cleave crack + heavy bone crunch noise
    addNoise(d, rate, 0, 0.065, 4800, 720, 1.1, 'bp', 0.88, 0.001, 0.016, rnd, 'white');
    addNoise(d, rate, 0.004, 0.13, 1450 * p, 260 * p, 1.1, 'lp', 0.62, 0.002, 0.036, rnd, 'pink');
    addSweep(d, rate, 0, 0.19, 190 * p, 40 * p, 0.96, 0.0015, 0.058, 'sine');
    // dry damped steel edge bite (cuts through combat without ringing like a bell)
    addFmHit(d, rate, 0.002, 0.12, 960 * p, 2240 * p, 2.4, 0.28, 0.034);
    addModal(
      d,
      rate,
      0.003,
      0.22,
      [
        [1480 * p, 0.48, 0.042],
        [2460 * p, 0.28, 0.028],
      ],
      0.001,
    );
    polish(d, rate, 1.95, 0.92);
  },
};

function bakeSplat(d: Float32Array, rate: number, rnd: () => number, fire: boolean): void {
  const p = 0.9 + rnd() * 0.2;
  // pressurized wet rupture pop + low fleshy boom
  addSweep(d, rate, 0, 0.19, 140 * p, 38 * p, 0.78, 0.003, 0.062, 'sine');
  addNoise(d, rate, 0, 0.16, 1600 * p, 340 * p, 1.4, 'lp', 0.68, 0.002, 0.048, rnd, 'pink');
  // squelching multi-bubble wet droplets (rising pitch bubble resonances)
  scatter(14, 0.015, 0.28, 1.4, rnd, (at, u) => {
    const f = (260 + rnd() * 720) * p;
    addSweep(d, rate, at, 0.042, f, f * 2.1, 0.18 * (1 - u * 0.6), 0.002, 0.014, 'sine');
    addNoise(d, rate, at, 0.03, 2200, 900, 2.5, 'bp', 0.14 * (1 - u * 0.5), 0.002, 0.01, rnd, 'white');
  });
  if (fire) {
    // searing fire-bloom ignition whoosh
    addNoise(d, rate, 0.008, 0.52, 420, 2400, 1.1, 'bp', 0.58, 0.045, 0.16, rnd, 'pink');
    addNoise(d, rate, 0.05, 0.45, 1900, 320, 0.8, 'lp', 0.42, 0.02, 0.17, rnd, 'brown');
  }
  polish(d, rate, fire ? 1.75 : 1.45, 0.9);
}

/** Visceral bloater / corpse rupture. */
export const SPLAT_SPEC: BakeSpec = {
  dur: 0.45,
  variants: 3,
  seed: 0x1107,
  bake: (d, rate, rnd) => bakeSplat(d, rate, rnd, false),
};

/** Burning bloater / fiery corpse detonation. */
export const SPLAT_FIRE_SPEC: BakeSpec = {
  dur: 0.62,
  variants: 3,
  seed: 0x1118,
  bake: (d, rate, rnd) => bakeSplat(d, rate, rnd, true),
};
