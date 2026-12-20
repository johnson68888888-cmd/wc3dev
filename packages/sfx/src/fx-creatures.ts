// Vocal-tract & brass physical-modeling SFX banks: zombie groans, boss titan roar and medieval war horn.
import type { BakeSpec } from './bank.ts';
import { addNoise, addSweep, fillPink, formantMix, polish, svfSweep } from './dsp.ts';

const TAU = Math.PI * 2;

/** Builds a glottal pulse train with ragged vocal-fry jitter + breath noise for creature vocal tracts. */
function glottalSource(
  len: number,
  rate: number,
  f0: number,
  f1: number,
  fryHz: number,
  fryAmt: number,
  breath: number,
  rnd: () => number,
): Float32Array {
  const src = new Float32Array(len);
  const pink = new Float32Array(len);
  fillPink(pink, rnd);
  let phase = 0;
  let jitter = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    // ragged sub-harmonic glottal instability (classic undead rasp)
    jitter = jitter * 0.992 + (rnd() * 2 - 1) * 0.08;
    const f = (f0 + (f1 - f0) * u) * (1 + Math.sin(TAU * fryHz * (i / rate)) * fryAmt + jitter);
    phase += Math.max(25, f) / rate;
    const p = phase - Math.floor(phase);
    // Rosenberg-like asymmetric glottal pulse (rich warm odd+even harmonics)
    const glottis = p < 0.38 ? Math.sin((p / 0.38) * Math.PI) : -0.22 * Math.exp(-(p - 0.38) * 9);
    const amp = Math.min(1, i / (rate * 0.14)) * Math.min(1, (len - i) / (rate * 0.28));
    src[i] = (glottis + pink[i] * breath) * amp;
  }
  return src;
}

/** Organic zombie groan: ragged vocal-fry glottal pulse through 3 morphing throat formants (dark undead vowel). */
export const GROAN_SPEC: BakeSpec = {
  dur: 1.15,
  variants: 4,
  seed: 0x40a1,
  bake(d, rate, rnd, v) {
    const len = d.length;
    const base = 72 + v * 11 + rnd() * 14;
    const src = glottalSource(len, rate, base * 1.12, base * 0.68, 17 + rnd() * 9, 0.09, 0.34, rnd);
    const vowel = v % 2 === 0;
    // parallel throat formants F1 (jaw), F2 (tongue), F3 (pharynx rasp)
    formantMix(src, d, rate, [
      [vowel ? 460 : 340, vowel ? 290 : 410, 4.5, 0.72],
      [vowel ? 1080 : 880, vowel ? 760 : 1120, 6.0, 0.52],
      [2350, 1780, 7.5, 0.22],
    ]);
    // wet phlegm air hiss
    addNoise(d, rate, 0.06, 0.85, 1400, 680, 2.2, 'bp', 0.18, 0.15, 0.32, rnd, 'pink');
    polish(d, rate, 1.55, 0.82);
  },
};

/** Boss / Champion / Wyrm titan roar: sub chest growl + 3 opening monster vocal formants + overdrive canyon breath. */
export const ROAR_SPEC: BakeSpec = {
  dur: 1.95,
  variants: 3,
  seed: 0x40b2,
  bake(d, rate, rnd) {
    const len = d.length;
    const p = 0.94 + rnd() * 0.12;
    const raw = new Float32Array(len);
    const pink = new Float32Array(len);
    fillPink(pink, rnd);
    let ph1 = 0;
    let ph2 = 0;
    let ph3 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const u = i / len;
      // pitch contour: savage inhale-rise to peak snarl at 22%, then dark guttural drop
      const contour = u < 0.22 ? 0.82 + (u / 0.22) * 0.56 : 1.38 - ((u - 0.22) / 0.78) * 0.66;
      const vib = 1 + Math.sin(TAU * (8.5 + u * 4) * t) * 0.045;
      const f = 62 * p * contour * vib;
      ph1 += f / rate;
      ph2 += (f * 1.498) / rate;
      ph3 += (f * 0.502) / rate;
      const s1 = 2 * (ph1 - Math.floor(ph1)) - 1;
      const s2 = 2 * (ph2 - Math.floor(ph2)) - 1;
      const s3 = Math.sin(TAU * ph3);
      const env = Math.min(1, t / 0.18) * (u > 0.55 ? Math.exp(-(u - 0.55) * 4.6) : 1);
      raw[i] = (s1 * 0.45 + s2 * 0.32 + s3 * 0.38 + pink[i] * 0.55) * env;
    }
    // monster mouth opening wide through parallel throat formants
    formantMix(raw, d, rate, [
      [320, 620, 3.2, 0.75],
      [780, 1550, 4.2, 0.58],
      [1850, 2650, 4.8, 0.32],
    ]);
    // chest sub-bass weight + roaring throat air turbulence
    addSweep(d, rate, 0.04, 1.5, 58 * p, 34 * p, 0.52, 0.16, 0.55, 'sine');
    addNoise(d, rate, 0.05, 1.65, 1800, 420, 1.2, 'bp', 0.42, 0.18, 0.55, rnd, 'pink');
    polish(d, rate, 2.4, 0.94);
  },
};

/** Medieval brass war horn: lip-buzz pitch scoop, 3 detuned ensemble horns, brass bore/bell formants and breath. */
export const HORN_SPEC: BakeSpec = {
  dur: 2.65,
  variants: 2,
  seed: 0x40c3,
  bake(d, rate, rnd) {
    const len = d.length;
    const base = 110 * (0.99 + rnd() * 0.02); // A2 war horn
    const buzz = new Float32Array(len);
    const pink = new Float32Array(len);
    fillPink(pink, rnd);
    // ensemble of 3 slightly detuned brass horns + sub-octave tuba warmth
    const voices = [
      [base, 0.48],
      [base * 1.006, 0.38],
      [base * 0.994, 0.36],
      [base * 1.498, 0.22], // natural fifth harmonic
      [base * 0.5, 0.24],
    ] as const;
    const phases = new Float64Array(voices.length);
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      // natural lip-buzz pitch scoop upward over the first 160ms + subtle stately vibrato
      const scoop = 1 - 0.075 * Math.exp(-t / 0.09);
      const vib = 1 + Math.sin(TAU * 4.6 * t) * 0.004 * Math.min(1, t / 0.5);
      const env = Math.min(1, t / 0.22) * (t > 1.55 ? Math.exp(-(t - 1.55) / 0.42) : 1);
      let sum = 0;
      for (let k = 0; k < voices.length; k++) {
        phases[k] += (voices[k][0] * scoop * vib) / rate;
        const p = phases[k] - Math.floor(phases[k]);
        // warm French/war-horn harmonic contour (rich fundamental + 2nd + restrained lip-buzz saw)
        const w = Math.sin(TAU * p) * 0.62 + Math.sin(TAU * 2 * p) * 0.24 + (2 * p - 1) * 0.34;
        sum += w * voices[k][1];
      }
      buzz[i] = (sum + pink[i] * 0.12) * env;
    }
    // brass tube warmth + mellow bell flare formants
    const body = new Float32Array(len);
    svfSweep(buzz, body, rate, 420, 860, 0.95, 'lp', 0.72);
    formantMix(buzz, body, rate, [
      [220, 240, 2.2, 0.62],
      [580, 680, 2.6, 0.4],
      [920, 1020, 3.0, 0.22],
    ]);
    for (let i = 0; i < len; i++) d[i] += body[i];
    addNoise(d, rate, 0, 1.8, 1450, 720, 1.8, 'bp', 0.1, 0.16, 0.55, rnd, 'pink');
    polish(d, rate, 1.38, 0.92);
  },
};
