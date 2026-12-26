// Print the surface and moving air of each body over the spatial bed. The client still plays a single sample.
import { execFileSync } from 'node:child_process';
import { FOLEY } from './cast-foley.ts';
import { TIDE_LAYERS } from './cast-layers.ts';
import { CALAMITY_LAYERS } from './cast-layers-calamity.ts';
import { CRIMSON_LAYERS } from './cast-layers-crimson.ts';
import { ENGINE_LAYERS } from './cast-layers-engine.ts';
import { SKY_LAYERS } from './cast-layers-sky.ts';
import { masterCast } from './cast-master.ts';
import { type Mix, RATE } from './cast-mix.ts';

type Take = keyof typeof FOLEY;
/** One dry recording at the instant of contact, or with gain, rate and delay in seconds.
 * Zero rate stretches a reverse swell all the way to the strike. */
type Tape = Take | readonly [what: Take, gain: number, rate?: number, at?: number];
export type Layers = Readonly<Record<string, readonly Tape[]>>;
const layers: Layers = { ...TIDE_LAYERS, ...SKY_LAYERS, ...CALAMITY_LAYERS, ...CRIMSON_LAYERS, ...ENGINE_LAYERS };
const close = new Set([
  'calamity:snap',
  'calamity:decree',
  'calamity:heart',
  'calamity:quakebeat',
  'calamity:discharge',
]);
const bytes = execFileSync(
  'ffmpeg',
  ['-v', 'error', '-i', 'tools/cast-foley.mp3', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'],
  { maxBuffer: 1 << 27 },
);
const pcm = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);

function peak(d: Float32Array): number {
  let top = 0;
  for (const sample of d) top = Math.max(top, Math.abs(sample));
  return top;
}

function play(print: Float32Array, tape: Tape): void {
  const [take, gain, speed = 1, delay = 0] = typeof tape === 'string' ? [tape, 1] : tape;
  const [offset, len] = FOLEY[take];
  const start = Math.round(offset * RATE);
  const left = Math.round(delay * RATE);
  const frames = Math.floor(len * RATE) - 2;
  const rate = speed || frames / (print.length - left);
  const size = Math.min(print.length - left, Math.floor(frames / rate));
  if (size <= 0 || start + frames >= pcm.length) throw Error(`Bad reel offset for ${take}`);
  const amp = gain / peak(pcm.subarray(start, start + frames));
  for (let i = 0; i < size; i++) {
    const p = speed ? i * rate : frames - i * rate;
    const k = Math.floor(p);
    const x = pcm[start + k];
    const wave = x + (pcm[start + k + 1] - x) * (p - k);
    const taper = Math.min(1, (size - i) / (RATE * (speed ? 0.074 : 0.012)), i / (RATE * 0.0014));
    const swell = speed ? 1 : 0.045 + 0.955 * (i / size) ** 1.5;
    print[left + i] += wave * amp * taper * swell;
  }
}

export function material(key: string, bed: Mix): Mix {
  const plan = layers[key];
  if (!plan?.length) throw Error(`Missing material for ${key}`);
  const surface = new Float32Array(bed.sides[0].length);
  for (const tape of plan) play(surface, tape);
  const crown = peak(surface);
  if (!Number.isFinite(crown) || crown < 0.015) throw Error(`Silent material for ${key}`);
  const level = Math.max(...bed.sides.map(peak));
  // Keep dry contacts in the centre and the rumble to the sides. Leave space for the caster's voice.
  const body = (close.has(key) ? 0.01 : 0.47) / Math.max(0.2, level);
  const detail = 0.91 / crown;
  const mix = bed
    .mid((d) => {
      for (let i = 0; i < d.length; i++) d[i] = d[i] * body + surface[i] * detail;
    })
    .done(1.1, Math.min(0.83, level * 1.5));
  return masterCast(
    key,
    mix,
    plan.some((tape) => typeof tape !== 'string' && tape[2] === 0),
  );
}
