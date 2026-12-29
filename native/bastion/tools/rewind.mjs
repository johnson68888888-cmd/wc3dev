// Render the father's clock from the recorded bell, ratchet, metal and rubble. Run from the repository root.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { SFX_ATLAS } from '../../../games/bastion3d/src/assets/sfx/sfx-atlas.ts';
import { SFX_CALAMITY } from '../../../games/bastion3d/src/assets/sfx/sfx-calamity.ts';
import { SFX_COMBAT } from '../../../games/bastion3d/src/assets/sfx/sfx-combat.ts';
import { SFX_WORKS } from '../../../games/bastion3d/src/assets/sfx/sfx-works.ts';

const hz = 32000;
const frames = (t) => Math.round(t * hz);
const fade = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
function sample(bank, [[from, length]], filter) {
  const input = `games/bastion3d/src/assets/sfx/sfx-${bank}.mp3`;
  const bytes = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-ss', from, '-t', length, '-i', input, '-af', filter, '-ac', 1, '-ar', hz, '-f', 'f32le', '-'],
    { maxBuffer: 2 ** 21, windowsHide: true },
  );
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
}

const bronze = sample('combat', SFX_COMBAT['cast-knell'], 'highpass=f=42,lowpass=f=6800');
const bell = sample('atlas', SFX_ATLAS.bell, 'highpass=f=100,lowpass=f=4800');
const ratchet = sample('calamity', SFX_CALAMITY['calamity:ratchet'], 'highpass=f=300');
const tooth = sample('works', SFX_WORKS['b-metal-hit2'], 'highpass=f=170');
const rubble = sample('works', SFX_WORKS['b-stone-fall'], 'highpass=f=65');
const grit = sample('combat', SFX_COMBAT['atk-rock'], 'highpass=f=480');

function layer(out, at, duration, source, offset, speed, gain, shape) {
  const start = frames(at);
  for (let i = 0; i < frames(duration); i++) {
    const x = frames(offset) + speed * i;
    const j = Math.floor(x);
    const v = source[j] + (source[j + 1] - source[j]) * (x - j);
    out[start + i] += v * gain * shape(i / hz, duration - i / hz);
  }
}

function rise() {
  const out = new Float64Array(frames(1.55));
  const swell = (t) => fade(t / 0.24) * (0.36 + (0.64 * t) / 1.55);
  layer(out, 0, 1.55, bronze, 1.23, -0.76, 1.05, swell);
  layer(out, 0, 1.55, bell, 1.02, -0.62, 0.31, swell);
  // The pawl catches just behind each tooth. Both the spacing and the slack shrink as the wheel speeds up.
  for (let t = 0.016, i = 0; t < 1.48; i++) {
    const gap = 0.225 - 0.138 * t;
    const hit = (age, left) => fade(age / 0.002) * fade(left / 0.024);
    const rate = 0.66 + t * 0.23;
    layer(out, t, Math.min(0.112, 1.55 - t), tooth, i % 3 ? 0.039 : 0.34, rate, 0.48, hit);
    const catchAt = t + gap * 0.27;
    layer(out, catchAt, Math.min(0.09, 1.55 - catchAt), ratchet, 0.21 + (i % 4) * 0.027, rate, 0.37, hit);
    t += gap;
  }
  return out.map((v, i) => v * fade((out.length - 1 - i) / frames(0.1)));
}

function stroke() {
  const out = new Float64Array(frames(1.2));
  const damp = (t, left) => fade(t / 0.003) * Math.exp(-3.3 * t) * fade(left / 0.24);
  layer(out, 0, 0.76, bronze, 0.022, 0.76, 1, damp);
  layer(out, 0, 0.58, bell, 0.007, 0.62, 0.42, damp);
  // Let the rolling stones converge on the dry stop, with the small grains reaching it first.
  const pull = (t, left) => fade(t / 0.32) * fade(left / 0.085);
  layer(out, 0.08, 1.12, rubble, 1.52, -0.87, 0.55, pull);
  layer(out, 0.17, 0.88, grit, 1.26, -1.22, 0.56, pull);
  layer(out, 0.38, 0.79, bronze, 0.82, -0.82, 0.32, pull);
  return out;
}

function save(name, mix, gain) {
  const pcm = Buffer.alloc(mix.length * 2);
  for (const [i, v] of mix.entries()) {
    const s = v * gain;
    if (!(Math.abs(s) < 0.9)) throw Error(`${name}: check level at frame ${i}`);
    pcm.writeInt16LE(Math.round(s * 32767), i * 2);
  }
  writeFileSync(`native/bastion/data/bake/${name}.pcm`, pcm);
}

save('cast-rewind-rise', rise(), 0.555);
save('cast-rewind', stroke(), 0.802);
