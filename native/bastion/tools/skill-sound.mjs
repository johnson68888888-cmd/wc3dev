// Mix a short stereo take per rehearsal using the same sample cuts and hit times as the game.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { bed, field } from './aura-sound.mjs';
import { take } from './companions/foley.mjs';
import { renderOrders } from './companions/orders.mjs';
import { mixWings } from './flight-foley.mjs';
import { cues as forms } from './skill-cues.mjs';
import { foley } from './skill-foley.mjs';
import { effects } from './skill-sounds-extra.mjs';

const folder = 'native/bastion/out/data/';
const { casts, feet, release, jump, run } = JSON.parse(read('native/bastion/client/skills/casts.json'));
const rules = {};
for (const line of read(`${folder}core/rules.jsonl`, 'utf8').trim().split(/\r?\n/)) {
  const { key, value } = JSON.parse(line);
  rules[key] = value;
}
const atlas = { ...rules['core:champion'].audio, ...rules['core:wild'].atlas, ...rules['core:war'].atlas };
const { clips, rate } = JSON.parse(read(`${folder}soundscape.json`));
const hz = 32000;
const pool = new Map();
const frames = (t) => Math.round(t * hz);
const clamp = (n) => Math.min(1, Math.max(0, n));

function source(key, n) {
  const body = key.startsWith('body-');
  const file = body
    ? 'bodies'
    : key.startsWith('lord:')
      ? 'casts'
      : key.startsWith('calamity:')
        ? 'calamity'
        : 'combat';
  if (body && (clips[key].channels !== 1 || clips[key].file !== 'bodies' || rate !== hz)) throw new Error(key);
  if (!pool.has(file)) pool.set(file, read(`${folder + file}.pcm`));
  const pcm = pool.get(file);
  const list = body ? clips[key].cuts : atlas[key];
  const [start, length] = list[n % list.length];
  if (frames(start) + frames(length) > pcm.length / 2) throw new Error(`Cut exceeds bank ${key}`);
  return new Int16Array(pcm.buffer, pcm.byteOffset + frames(start) * 2, frames(length));
}

function add(out, when, key, level, speed = 1, from = 0, to = from, n = 0, trim = 0, duration = 9) {
  const data = source(key, n);
  const back = speed < 0;
  const pitch = Math.abs(speed);
  const offset = frames(trim);
  const span = Math.min(frames(duration), Math.floor((data.length - offset - 1) / pitch));
  const at = frames(when);
  const gain = 10 ** (level / 20) / 32768;
  for (let i = Math.max(0, -at); i < Math.min(span, out.length / 2 - at); i++) {
    const cursor = offset + i * pitch;
    const step = back ? data.length - 1.001 - cursor : cursor;
    const j = Math.floor(step);
    const raw = data[j] + (data[j + 1] - data[j]) * (step - j);
    const env = clamp(i / 131) * clamp((span - i) / Math.min(span / 4, 2917));
    const pan = (from + (to - from) * clamp(i / (span * 0.9)) + 1) * Math.PI * 0.25;
    const s = raw * env * gain;
    out[(i + at) * 2] += s * Math.cos(pan);
    out[(i + at) * 2 + 1] += s * Math.sin(pan);
  }
}

// Two launches share one low rumble. The second attack opens as the column pinches shut.
function pillar({ hit: h, after: [sun] }, play) {
  play(0, 'arc-gather', -5, 1.67);
  play(h - 0.07, 'cast-sun-impact', -7, 1.23);
  play(h, 'lord:rift', -3, 0.84);
  play(h + 0.17, 'cast-fire-trail', -9, 1.17, -0.38, 0.41);
  play(h + 0.23, 'lord:stones', -16, 1.1, 0.59, -0.36);
  play(h + sun - 0.88, 'arc-gather', -3, 0.81, 0.35, -0.09);
  play(h + sun, 'arc-sunfall', -3, 0.89);
  play(h + sun + 0.09, 'lord:burst', -5, 1.09);
  play(h + sun + 0.57, 'lord:stones', -14, 1.36, -0.51, 0.55);
}
function tide({ hit: h }, play) {
  play(0.057, 'calamity:ruffle', -5, 1.07, -0.28);
  play(0.11, 'calamity:gush', -8, 0.85, -0.46, 0.03);
  play(h + release - 0.104, 'blade-pass', -1, 1.03, -0.61, 0.69, 1);
  play(h + release - 0.053, 'atk-water', -5, 1.04, -0.39, 0.69);
  play(h, 'calamity:plunge', -3, 0.87, 0.13);
  play(h + 0.03, 'calamity:splash', -3, 1.08, 0.07, -0.68);
  play(h + 0.16, 'calamity:torrent', -5, 0.79, 0.47, -0.39);
  play(h + 0.16, 'cast-cyclone', -17, 1.16, 0.63, -0.53, 0, 0.11, 2.36);
  play(h + 0.91, 'calamity:gush', -5, 0.83, -0.39, 0.71);
  play(h + 1.63, 'calamity:splash', -7, 0.89, -0.66, 0.32);
  play(h + 2.12, 'atk-water', -10, 1.14, 0.58, -0.17);
}
function rain({ hit: h, after: [fall], gather, volley }, play) {
  play(0, 'arc-thousand', -3, 0.85, -0.73, 0.42);
  play(0.16, 'cast-slipstream', -3, 1.58, -0.43, 0.62);
  play(h - 0.17, 'calamity:stormsteel', -6, 1.11, 0.48, -0.23);
  for (let i = 0; i < 14; i++) {
    const t = h + (i * volley) / 13;
    const p = 0.35 * Math.sin(i * 2.06);
    play(t, 'calamity:rainsteel', -11 - (i % 3), 0.81 + 0.071 * (i % 4), 0.54, p);
    if (i % 3 === 0) play(t, 'atk-freeze', -5, 1.13 - 0.05 * i, p);
  }
  play(h, 'cast-frostnova', -9, 0.89);
  play(h + 0.53, 'lord:stones', -15, 1.51, -0.33, 0.42);
  play(h + gather - 0.05, 'wave-moon', -4, 0.84, -0.72, 0.43);
  play(h + gather + 0.13, 'arc-gather', -5, 0.93, -0.34, 0.41);
  play(h + gather + 0.32, 'cast-echo', -6, 1.47, 0.37, -0.12);
  play(h + fall - 0.18, 'arc-descend', -1, 0.93);
  play(h + fall, 'cast-awake-sun', -5, 0.91);
  play(h + fall, 'lord:drop', -3, 1.03);
  play(h + fall + 0.29, 'calamity:shatter', -4, 1.26, -0.36, 0.43);
}
function storm({ hit: h, after: [near, far, split, last] }, play) {
  play(0, 'atk-draw', -2, 1.39, -0.21, 0.13);
  play(0.08, 'arc-peakbolts', -7, 1.1, -0.17);
  play(h - 0.15, 'cast-wind-down', -5, 1.21, -0.49, 0.73);
  play(h, 'cast-bladestorm', -7, 1.15);
  play(h + near - 0.054, 'atk-storm', -3, 0.95, -0.57);
  play(h + near, 'cast-thunder', -9, 1.31, -0.52, 0.21);
  play(h + far - 0.041, 'atk-shock', -3, 1.14, 0.41);
  play(h + far, 'calamity:discharge', -8, 1.18, 0.61, -0.29);
  play(h + split - 0.025, 'atk-shock', -4, 0.82, -0.12);
  play(h + split, 'cast-thunder', -5, 1.2, -0.4, 0.45);
  play(h + last - 0.15, 'calamity:mirage', -9, 1.5);
  play(h + last, 'arc-sundered', -3, 0.88);
  play(h + last, 'cast-thunder', -2, 0.83);
  play(h + last + 0.14, 'lord:rift', -9, 1.43, 0.03, 0.4);
  play(h + last + 0.49, 'lord:stones', -11, 1.8, 0.64, -0.66);
}
function current({ hit: h, after }, play) {
  for (const [j, t] of [0, ...after].entries()) {
    const x = j * 0.31 - 0.54;
    play(h + t - 0.119, 'blade-pass', -3, [1.13, 0.96, 1.22, 0.81][j], x - 0.2, x + 0.3, j);
    play(h + t - 0.051, 'calamity:gush', -3 - (j % 2), 1.41 - 0.15 * j, x + 0.12, x - 0.31);
    play(h + t, 'wave-moon', -8, 1.09 + 0.11 * j, x);
  }
  play(h + 0.53, 'calamity:splash', -9, 1.14, 0.29, -0.46);
  play(h + after.at(-1), 'cast-gale-hit', -11, 1.16, 0.37);
  play(h + 1.35, 'atk-water', -12, 0.83, 0.38, -0.46);
}
function sprint({ hit: h }, play, ink) {
  play(0, 'cast-windwalk', -7, ink ? 0.99 : 1.23, -0.21, 0.53);
  play(h, ink ? 'calamity:sprint' : 'wave-moon', -5, 0.83, 0.13, -0.4);
  play(h + 0.14, 'cast-slipstream', -7, ink ? 1.04 : 0.89, 0.53, -0.64);
  for (const [i, t] of feet.entries()) {
    const p = i % 2 ? 0.21 : -0.03;
    const landing = i === 4;
    play(h + t - 0.024, 'body-robe-step', landing ? 2 : -1, 1.1 + (i % 3) * 0.047, p, p, i);
    play(h + t, ink ? 'atk-sword' : 'calamity:gush', landing ? -8 : -14, 1.57 - (i % 3) * 0.21, p, -0.5, i, 0, 0.28);
  }
  play(h + jump - 0.14, 'calamity:ruffle', -5, 1.27, -0.05, 0.38);
  play(h + jump, ink ? 'blade-pass' : 'calamity:mirage', ink ? -6 : -7, 0.96, 0.47, -0.61);
  play(h + run - 0.18, 'calamity:skid', -6, 1.13, 0.4);
  if (!ink) {
    play(h + 0.18, 'calamity:wing', -13, 1.31, -0.24, -0.6);
    play(h + 1.3, 'cast-echo', -15, 1.71, -0.5, 0.18);
  }
}
const cues = { pillar, tide, rain, storm, current, dash: sprint, ink: sprint, ...forms, ...foley, ...effects };

function render(key, row, cue = cues[key], loop = false) {
  const mix = new Float64Array(frames(row.life) * 2);
  cue(row, (...args) => add(mix, ...args), key === 'ink');
  const bytes = Buffer.alloc(mix.length * 2 + 44);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(hz, 24);
  bytes.writeUInt32LE(hz * 4, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  for (let i = 0; i < mix.length; i++) {
    const fade = loop ? 1 : clamp((mix.length - i) / (hz * 0.46)) * clamp(i / 611);
    const s = 0.86 * Math.tanh(1.58 * mix[i]) * fade;
    bytes.writeInt16LE(Math.round(s * 32767), 44 + 2 * i);
  }
  write(`${folder}skill-${key}.wav`, bytes);
}
for (const [key, row] of Object.entries(casts))
  render(key, { feet, run, ...row }, row.section ? take.bind(null, key) : cues[key]);
const fields = JSON.parse(read('native/bastion/client/skills/auras.json'));
for (const [key, row] of Object.entries(fields.fields)) {
  render(key, { ...fields.preview, ...row }, field.bind(null, key));
  render(key + '-idle', { period: row.period, life: row.period * 4 }, bed.bind(null, key), true);
}
mixWings(render);
renderOrders(render, casts);
