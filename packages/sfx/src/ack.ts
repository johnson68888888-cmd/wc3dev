// Tactile medieval unit acknowledgement cues: equipment Foley transient + restrained musical signal motif.
import type { BakeSpec } from './bank.ts';
import { addFmHit, addKarplus, addModal, addNoise, addSweep, polish, svfSweep } from './dsp.ts';

/** One kind's voice: base pitch (Hz) and glide factor, syllable count and length, timbre family, brightness. */
export interface AckVoice {
  hz: number;
  /** pitch multiplier reached at the end of each syllable (<1 falls, >1 rises) */
  glide: number;
  blips: number;
  /** seconds per syllable */
  len: number;
  wave: OscillatorType;
  /** low-pass cutoff, Hz */
  cut: number;
}

/** Minimum gap between two acknowledgements of one unit kind, ms. */
export const ACK_GAP = 250;
export type AckKind = 'select' | 'order';

/** Active one-shot voice handle used to mono-choke overlapping unit dialogue. */
export interface LiveVoice {
  readonly src: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly end: number;
  readonly priority?: number;
}

/** Caches and returns the bake spec for one unit kind + acknowledgement kind. */
export function cachedAckSpec(cache: Map<string, BakeSpec>, key: string, v: AckVoice, kind: AckKind): BakeSpec {
  let spec = cache.get(key);
  if (!spec) {
    spec = ackSpec(v, kind);
    cache.set(key, spec);
  }
  return spec;
}

/** Smoothly fades and stops an active unit voice over 25 ms so rapid commands never talk over each other. */
export function chokeVoice(prev: LiveVoice | undefined, now: number): void {
  if (!prev || now >= prev.end) return;
  const g = prev.gain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(Math.max(0.0001, g.value), now);
  g.linearRampToValueAtTime(0.0001, now + 0.025);
  try {
    prev.src.stop(now + 0.03);
  } catch {
    /* source already stopped */
  }
}

/** Orders sound crisper, brisker and slightly elevated compared to selections. */
const ACK_ORDER = { pitch: 1.18, len: 0.72 } as const;

function addPlateFoley(d: Float32Array, rate: number, g: number, rnd: () => number): void {
  // heavy iron plate / shield knock + leather cuff rustle
  addSweep(d, rate, 0, 0.085, 138, 48, g * 0.78, 0.002, 0.028, 'sine');
  addModal(
    d,
    rate,
    0,
    g * 0.72,
    [
      [620, 0.58, 0.048],
      [1340, 0.42, 0.034],
      [2380, 0.22, 0.018],
    ],
    0.001,
  );
  addNoise(d, rate, 0.004, 0.05, 1900, 720, 1.5, 'bp', g * 0.34, 0.002, 0.014, rnd, 'pink');
}

function addBladeFoley(d: Float32Array, rate: number, v: AckVoice, g: number, rnd: () => number): void {
  if (v.hz < 230) {
    // frost / undead iron chill whisper
    addModal(
      d,
      rate,
      0,
      g * 0.62,
      [
        [v.hz * 2.5, 0.55, 0.085],
        [v.hz * 5.04, 0.34, 0.052],
      ],
      0.002,
    );
    addNoise(d, rate, 0, 0.12, 2600, 760, 2.2, 'bp', g * 0.52, 0.01, 0.038, rnd, 'pink');
    return;
  }
  if (v.hz > 360) {
    // torch flare puff + crisp ember snap
    addNoise(d, rate, 0, 0.13, 420, 2100, 1.4, 'bp', g * 0.58, 0.014, 0.042, rnd, 'pink');
    addNoise(d, rate, 0.018, 0.032, 4200, 1600, 2.2, 'bp', g * 0.38, 0.001, 0.009, rnd, 'white');
    return;
  }
  // heroic unsheathed steel ring + scabbard leather draw
  addNoise(d, rate, 0, 0.075, 1700, 4400, 2.4, 'bp', g * 0.48, 0.008, 0.022, rnd, 'pink');
  addModal(
    d,
    rate,
    0.004,
    g * 0.58,
    [
      [1780, 0.52, 0.075],
      [2940, 0.34, 0.052],
    ],
    0.0015,
  );
}

function addWoodOrLatchFoley(d: Float32Array, rate: number, v: AckVoice, g: number, rnd: () => number): void {
  if (v.wave === 'triangle' && v.hz >= 360) {
    // taut bowstring finger-pluck + wooden arrow notch
    addKarplus(d, rate, 0, 0.14, 240, 205, 0.974, 0.48, g * 0.62, rnd);
    addNoise(d, rate, 0, 0.028, 3200, 1300, 1.6, 'bp', g * 0.42, 0.001, 0.008, rnd, 'white');
    return;
  }
  if (v.wave === 'triangle') {
    // heavy oak mortar stock knock + iron pin click
    addSweep(d, rate, 0, 0.08, 155, 58, g * 0.65, 0.002, 0.025, 'sine');
    addModal(
      d,
      rate,
      0,
      g * 0.64,
      [
        [360, 0.68, 0.034],
        [820, 0.34, 0.02],
      ],
      0.001,
    );
    return;
  }
  if (v.hz < 400) {
    // crisp double rifle bolt click-clack
    addFmHit(d, rate, 0, 0.032, 1650, 3820, 2.6, g * 0.52, 0.01);
    addFmHit(d, rate, 0.048, 0.038, 2180, 4410, 2.2, g * 0.48, 0.012);
    return;
  }
  // warm bronze sanctuary chime
  addModal(
    d,
    rate,
    0,
    g * 0.58,
    [
      [v.hz * 2.0, 0.55, 0.14],
      [v.hz * 3.01, 0.36, 0.095],
      [v.hz * 4.5, 0.18, 0.06],
    ],
    0.002,
  );
}

function addEquipmentFoley(d: Float32Array, rate: number, v: AckVoice, order: boolean, rnd: () => number): void {
  const g = order ? 0.78 : 0.68;
  if (v.wave === 'square') addPlateFoley(d, rate, g, rnd);
  else if (v.wave === 'sawtooth') addBladeFoley(d, rate, v, g, rnd);
  else addWoodOrLatchFoley(d, rate, v, g, rnd);
}

const RISE_STEPS = [1, 1.25, 1.5] as const;
const FALL_STEPS = [1, 0.94, 0.84] as const;

function addMotif(raw: Float32Array, rate: number, v: AckVoice, order: boolean, rnd: () => number): void {
  const len = Math.max(0.06, v.len * (order ? ACK_ORDER.len : 1));
  const pScale = order ? ACK_ORDER.pitch : 1;
  const count = order ? Math.min(3, Math.max(2, v.blips)) : Math.min(2, v.blips);
  // Subtle natural pitch inflection (zero cartoon wah-wah glide)
  const bend = Math.max(0.95, Math.min(1.05, 1 + (v.glide - 1) * 0.14));
  const steps = order || v.glide >= 1 ? RISE_STEPS : FALL_STEPS;
  const bright = v.wave === 'sawtooth' ? 0.44 : v.wave === 'square' ? 0.32 : 0.28;
  for (let i = 0; i < count; i++) {
    const at = 0.022 + i * len * 0.92;
    const f0 = v.hz * pScale * steps[i % steps.length] * (0.99 + rnd() * 0.02);
    const f1 = f0 * bend;
    addKarplus(raw, rate, at, len * 1.65, f0, f1, 0.986, bright, 0.44, rnd);
    addSweep(raw, rate, at, len * 1.25, f0, f1, 0.24, 0.008, len * 0.48, 'tri');
    addModal(
      raw,
      rate,
      at,
      0.16,
      [
        [f0 * 1.5, 0.55, len * 0.52],
        [f0 * 2.0, 0.32, len * 0.36],
      ],
      0.003,
    );
  }
}

function voiceSeed(v: AckVoice, kind: AckKind): number {
  let h = (Math.round(v.hz * 10) ^ (v.blips * 131) ^ (Math.round(v.cut) << 3)) >>> 0;
  for (let i = 0; i < v.wave.length; i++) h = Math.imul(h ^ v.wave.charCodeAt(i), 0x45d9f3b) >>> 0;
  return (h ^ (kind === 'order' ? 0x51a7 : 0x19c3)) >>> 0 || 1;
}

/** Builds a lazy-bake specification for one unit acknowledgement voice and command kind. */
function ackSpec(v: AckVoice, kind: AckKind): BakeSpec {
  const order = kind === 'order';
  const len = Math.max(0.06, v.len * (order ? ACK_ORDER.len : 1));
  const count = order ? Math.min(3, Math.max(2, v.blips)) : Math.min(2, v.blips);
  const dur = Math.min(0.62, Math.max(0.24, 0.06 + count * len * 0.95 + len * 1.1));
  return {
    dur,
    variants: 2,
    seed: voiceSeed(v, kind),
    bake(d, rate, rnd) {
      const raw = new Float32Array(d.length);
      addMotif(raw, rate, v, order, rnd);
      const cut = Math.min(2600, Math.max(680, v.cut * (order ? 1.05 : 0.85)));
      svfSweep(raw, d, rate, cut * 1.1, cut * 0.6, 0.85, 'lp', 0.62);
      addEquipmentFoley(d, rate, v, order, rnd);
      polish(d, rate, 1.12, 0.82);
    },
  };
}
