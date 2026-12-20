// Sample-rate procedural DSP primitives for baking layered physical-modeling audio buffers.

export type SvfMode = 'lp' | 'bp' | 'hp';
export type WaveKind = 'sine' | 'tri' | 'saw' | 'sq';

/** Modal resonator partial: frequency Hz, relative amplitude, exponential decay s, optional end-frequency ratio. */
export type ModeSpec = readonly [freq: number, amp: number, dec: number, bend?: number];

/** Parallel vocal / body formant band: start Hz, end Hz, resonance Q, mix gain. */
export type FormantSpec = readonly [f0: number, f1: number, q: number, gain: number];

const TAU = Math.PI * 2;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Paul Kellet pink noise (-3 dB/oct), normalized roughly to [-1, 1]. */
export function fillPink(out: Float32Array, rnd: () => number): void {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < out.length; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.16;
    b6 = w * 0.115926;
  }
}

/** Leaky-integrated brown noise (-6 dB/oct), normalized roughly to [-1, 1]. */
export function fillBrown(out: Float32Array, rnd: () => number, leak = 0.994): void {
  let y = 0;
  for (let i = 0; i < out.length; i++) {
    y = y * leak + (rnd() * 2 - 1) * 0.11;
    out[i] = y;
  }
}

/** Unconditionally stable Cytomic ZDF state-variable filter with exponential cutoff sweep from f0 to f1 Hz. */
export function svfSweep(
  src: Float32Array,
  out: Float32Array,
  rate: number,
  f0: number,
  f1: number,
  q: number,
  mode: SvfMode,
  gain = 1,
): void {
  const n = Math.min(src.length, out.length);
  if (n === 0) return;
  const k = 1 / Math.max(0.2, q);
  const ratio = Math.max(10, f1) / Math.max(10, f0);
  let ic1 = 0;
  let ic2 = 0;
  for (let i = 0; i < n; i++) {
    const fc = Math.max(10, f0) * ratio ** (i / n);
    const g = Math.tan(Math.PI * clamp(fc / rate, 0.0005, 0.45));
    const a1 = 1 / (1 + g * (g + k));
    const a2 = g * a1;
    const a3 = g * a2;
    const v0 = src[i];
    const v3 = v0 - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const y = mode === 'lp' ? v2 : mode === 'bp' ? v1 : v0 - k * v1 - v2;
    out[i] += y * gain;
  }
}

/** Runs excitation `src` through parallel sweeping resonant bandpass formants and sums into `out`. */
export function formantMix(src: Float32Array, out: Float32Array, rate: number, bands: readonly FormantSpec[]): void {
  for (const [f0, f1, q, g] of bands) svfSweep(src, out, rate, f0, f1, q, 'bp', g);
}

/** Sample envelope: linear attack over `a` samples, exponential decay with time constant `dec` samples. */
function envAt(i: number, a: number, dec: number): number {
  const atk = a > 1 ? Math.min(1, i / a) : 1;
  return atk * Math.exp(-Math.max(0, i - a) / Math.max(1, dec));
}

function sampleWave(phase: number, wave: WaveKind): number {
  const u = phase - Math.floor(phase);
  if (wave === 'sine') return Math.sin(u * TAU);
  if (wave === 'tri') return 1 - 4 * Math.abs(u - 0.5);
  if (wave === 'saw') return 2 * u - 1;
  return u < 0.5 ? 1 : -1;
}

/** Adds a pitch-sweeping oscillator with attack/decay envelope into `out`. */
export function addSweep(
  out: Float32Array,
  rate: number,
  startS: number,
  durS: number,
  f0: number,
  f1: number,
  amp: number,
  aS: number,
  decS: number,
  wave: WaveKind = 'sine',
): void {
  const i0 = Math.max(0, Math.round(startS * rate));
  const len = Math.min(out.length - i0, Math.round(durS * rate));
  if (len <= 0) return;
  const a = aS * rate;
  const dec = decS * rate;
  const ratio = Math.max(1, f1) / Math.max(1, f0);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const f = f0 * ratio ** (i / len);
    phase += f / rate;
    out[i0 + i] += sampleWave(phase, wave) * amp * envAt(i, a, dec);
  }
}

/** Adds an FM burst (carrier + decaying modulator) for metallic transients, bells and clangs. */
export function addFmHit(
  out: Float32Array,
  rate: number,
  startS: number,
  durS: number,
  fc: number,
  fm: number,
  index: number,
  amp: number,
  decS: number,
  modDecS = decS * 0.35,
): void {
  const i0 = Math.max(0, Math.round(startS * rate));
  const len = Math.min(out.length - i0, Math.round(durS * rate));
  if (len <= 0) return;
  const dec = decS * rate;
  const mdec = modDecS * rate;
  const a = Math.max(1, 0.0015 * rate);
  for (let i = 0; i < len; i++) {
    const t = i / rate;
    const mod = Math.sin(TAU * fm * t) * index * Math.exp(-i / Math.max(1, mdec));
    out[i0 + i] += Math.sin(TAU * fc * t + mod) * amp * envAt(i, a, dec);
  }
}

/** Adds damped modal resonators (steel blades, bells, coins, anvils, wood, ice) into `out`. */
export function addModal(
  out: Float32Array,
  rate: number,
  startS: number,
  amp: number,
  modes: readonly ModeSpec[],
  attackS = 0.0015,
): void {
  const i0 = Math.max(0, Math.round(startS * rate));
  const a = Math.max(1, attackS * rate);
  for (const [freq, rel, decS, bend = 1] of modes) {
    if (freq >= rate * 0.47) continue;
    const len = Math.min(out.length - i0, Math.round(decS * 5.2 * rate));
    const dec = Math.max(1, decS * rate);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const f = bend === 1 ? freq : freq * (1 + (bend - 1) * (1 - Math.exp(-i / (dec * 0.35))));
      phase += (TAU * f) / rate;
      out[i0 + i] += Math.sin(phase) * amp * rel * envAt(i, a, dec);
    }
  }
}

/** Karplus-Strong physical plucked string waveguide with optional pitch drop (bows, ballistas, harps). */
export function addKarplus(
  out: Float32Array,
  rate: number,
  startS: number,
  durS: number,
  f0: number,
  f1: number,
  damp: number,
  bright: number,
  amp: number,
  rnd: () => number,
): void {
  const i0 = Math.max(0, Math.round(startS * rate));
  const len = Math.min(out.length - i0, Math.round(durS * rate));
  if (len <= 0) return;
  const maxD = Math.max(8, Math.ceil(rate / Math.max(20, Math.min(f0, f1))) + 4);
  const ring = new Float32Array(maxD);
  const initD = Math.min(maxD - 2, Math.max(4, Math.round(rate / f0)));
  let prev = 0;
  for (let i = 0; i < initD; i++) {
    const w = rnd() * 2 - 1;
    prev = prev * (1 - bright) + w * bright;
    ring[i] = prev;
  }
  let w = initD % maxD;
  let lp = 0;
  const ratio = f1 / f0;
  for (let i = 0; i < len; i++) {
    const delay = clamp(rate / (f0 * ratio ** (i / len)), 2, maxD - 2);
    const r = (w - delay + maxD * 2) % maxD;
    const ri = Math.floor(r);
    const frac = r - ri;
    const s = ring[ri] * (1 - frac) + ring[(ri + 1) % maxD] * frac;
    lp = (s + lp) * 0.5 * damp;
    ring[w] = lp;
    w = (w + 1) % maxD;
    const fade = i > len - rate * 0.02 ? (len - i) / (rate * 0.02) : 1;
    out[i0 + i] += s * amp * fade;
  }
}

/** Generates a filtered white/pink/brown noise burst with attack/decay envelope and adds it into `out`. */
export function addNoise(
  out: Float32Array,
  rate: number,
  startS: number,
  durS: number,
  f0: number,
  f1: number,
  q: number,
  mode: SvfMode,
  amp: number,
  aS: number,
  decS: number,
  rnd: () => number,
  color: 'white' | 'pink' | 'brown' = 'pink',
): void {
  const i0 = Math.max(0, Math.round(startS * rate));
  const len = Math.min(out.length - i0, Math.round(durS * rate));
  if (len <= 0) return;
  const raw = new Float32Array(len);
  if (color === 'pink') fillPink(raw, rnd);
  else if (color === 'brown') fillBrown(raw, rnd);
  else for (let i = 0; i < len; i++) raw[i] = rnd() * 2 - 1;
  const filt = new Float32Array(len);
  svfSweep(raw, filt, rate, f0, f1, q, mode, 1);
  const a = aS * rate;
  const dec = decS * rate;
  for (let i = 0; i < len; i++) out[i0 + i] += filt[i] * amp * envAt(i, a, dec);
}

/** Stochastic grain scheduler for footsteps, debris rubble, ice shatters and droplet splashes. */
export function scatter(
  count: number,
  startS: number,
  spanS: number,
  skew: number,
  rnd: () => number,
  emit: (atS: number, u: number) => void,
): void {
  for (let k = 0; k < count; k++) {
    const u = rnd() ** skew;
    emit(startS + u * spanS, u);
  }
}

/** DC-block, optional asymmetric soft saturation, post-sat DC-block, edge fade, and true-peak normalization. */
export function polish(buf: Float32Array, rate: number, drive = 1, peakTarget = 0.9): void {
  let x1 = 0;
  let y1 = 0;
  let sx1 = 0;
  let sy1 = 0;
  let max = 0;
  const fade = Math.min(Math.floor(buf.length / 4), Math.max(4, Math.round(rate * 0.004)));
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const dc = x - x1 + 0.995 * y1;
    x1 = x;
    y1 = dc;
    let y = dc;
    if (drive > 1) {
      const sat = Math.tanh((dc + 0.06 * dc * dc) * drive) / Math.tanh(drive);
      y = sat - sx1 + 0.995 * sy1;
      sx1 = sat;
      sy1 = y;
    }
    if (i < fade) y *= i / fade;
    else if (i >= buf.length - fade) y *= (buf.length - 1 - i) / fade;
    buf[i] = y;
    const a = Math.abs(y);
    if (a > max) max = a;
  }
  if (max > 1e-6 && (max > peakTarget || peakTarget > 0)) {
    const scale = peakTarget / max;
    for (let i = 0; i < buf.length; i++) buf[i] *= scale;
  }
}
