// Bake unit voices, footsteps and landscape beds as PCM with a table of cuts.
import { execFileSync } from 'node:child_process';
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { SFX_ATLAS } from '../../../games/bastion3d/src/assets/sfx/sfx-atlas.ts';
import { SFX_BODIES } from '../../../games/bastion3d/src/assets/sfx/sfx-bodies.ts';
import { SFX_CALAMITY } from '../../../games/bastion3d/src/assets/sfx/sfx-calamity.ts';
import { SFX_CASTS } from '../../../games/bastion3d/src/assets/sfx/sfx-casts.ts';
import { SFX_COMBAT } from '../../../games/bastion3d/src/assets/sfx/sfx-combat.ts';
import { SFX_LANDSCAPE } from '../../../games/bastion3d/src/assets/sfx/sfx-landscape.ts';
import { SFX_SIGNALS } from '../../../games/bastion3d/src/assets/sfx/sfx-signals.ts';
import { SFX_SKY } from '../../../games/bastion3d/src/assets/sfx/sfx-sky.ts';
import { SFX_VOICES_EN } from '../../../games/bastion3d/src/assets/sfx/sfx-voices-en.ts';
import { SFX_WORKS } from '../../../games/bastion3d/src/assets/sfx/sfx-works.ts';
import { INVOCATION, MIX } from '../../../games/bastion3d/src/data/battle-sound.ts';
import { CALAMITY_CUES } from '../../../games/bastion3d/src/data/calamity-cues.ts';
import { LORD_CUES } from '../../../games/bastion3d/src/data/caldera-sound.ts';
import { BLD_MATERIAL } from '../../../games/bastion3d/src/data/material.ts';
import { MOOD } from '../../../games/bastion3d/src/data/music.ts';
import { FOLLOW, KING_IMPACT, KING_PREPARE, WEAPON_SOUND } from '../../../games/bastion3d/src/data/skill-sound.ts';
import { SKY_CUES } from '../../../games/bastion3d/src/data/sky-sound.ts';
import { SOUNDSCAPE } from '../../../games/bastion3d/src/data/soundscape.ts';
import { STAG_BLOW, STAG_CHARGE, STAG_LAND, STAG_PULL } from '../../../games/bastion3d/src/data/stag-sound.ts';
import { COURT_CUES } from '../../../games/bastion3d/src/data/tide-sound.ts';
import { UNIT_SOUNDS } from '../../../games/bastion3d/src/data/unit-sound.ts';

const RATE = 32000;
const dst = 'native/bastion/out/data/';
const units = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const models = new Map(units.filter((u) => u.model).map((u) => [u.model, u.role]));
// Fighters whose key here differs from the web's.
const ALIAS = {
  'walker-a': 'walker',
  'walker-b': 'walker',
  fatty: 'fat',
  'plague-king': 'king',
  'ranger-unit': 'ranger',
  ranger: 'hero',
  'iron-guard': 'iron',
  'frost-knight': 'lichking',
  K24: 'bone-emperor',
  N01: 'fallen-emperor',
  V12: 'pale-widow',
  M33: 'abyss-mother',
  R01: 'runaway-god',
  N02: 'eclipsed-god',
  V13: 'blood-ancestor',
  'visitor-chief0': 'C02',
  'visitor-chief1': 'C02',
  'visitor-chief2': 'C02',
  'visitor-J3': 'sky-ascended',
  'visitor-arc-S03A': 'arcane-goddess',
  'visitor-arc-S07': 'arcane-empress',
};
function voice(u) {
  const key = u.key.slice(5);
  const name = [ALIAS[key], u.role, models.get(key), key.replace('visitor-', '')].find((k) => k && UNIT_SOUNDS[k]);
  if (!name) throw Error(`No voice for ${key}`);
  return { uid: u.key, name, ...UNIT_SOUNDS[name] };
}
const cast = units.map(voice);
const clips = {};
const rules = read('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const blows = rules.flatMap(({ value }) => value.sounds ?? []).map((s) => s.split('@')[0].replace(/^cast:/, ''));
const used = new Set([...cast.flatMap((u) => [u.step, u.wound, u.die, u.attack, u.impact]), ...blows]);
function take(file, atlas, channels, wants) {
  for (const [key, cuts] of Object.entries(atlas)) if (wants(key)) clips[key] = { file, channels, cuts };
}
const named = (key) => /^unit-.*-(select|order)$/.test(key) && cast.some((u) => key.startsWith(`unit-${u.name}-`));
take('combat', SFX_COMBAT, 1, () => true);
take('sky', SFX_SKY, 1, () => true);
take('works', SFX_WORKS, 1, () => true);
take('signals', SFX_SIGNALS, 1, (k) => ['cue-wake', 'cue-soul', 'cue-learn', 'cue-awake', 'cue-revive'].includes(k));
take('bodies', SFX_BODIES, 1, (k) => used.has(k) || named(k));
take('voices', SFX_VOICES_EN, 1, () => true);
take('beds', SFX_LANDSCAPE, 2, () => true);
take('score', SFX_ATLAS, 2, (k) => k.startsWith('step:'));
// The shared atlas also holds the retired music. Keep only the footfalls and rebase their sample offsets.
function footsteps(input, shape, channels) {
  const bytes = channels * 2;
  const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', input, ...shape, 'pipe:1'], {
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  const parts = [];
  let offset = 0;
  for (const clip of Object.values(clips)) {
    if (clip.file !== 'score') continue;
    clip.cuts = clip.cuts.map(([start, length]) => {
      const first = Math.round(start * RATE);
      const frames = Math.round(length * RATE);
      if ((first + frames) * bytes > pcm.length) throw Error('Footstep exceeds atlas');
      parts.push(pcm.subarray(first * bytes, (first + frames) * bytes));
      const cut = [offset / RATE, frames / RATE];
      offset += frames;
      return cut;
    });
  }
  return Buffer.concat(parts);
}
// The web combat bank has a different, five-second cast-rewind for a public announcement.
for (const key of ['cast-rewind-rise', 'cast-rewind']) {
  const pcm = read(`native/bastion/data/bake/${key}.pcm`);
  clips[key] = { file: key, channels: 1, cuts: [[0, pcm.length / (2 * RATE)]] };
  write(`${dst}${key}.pcm`, pcm);
}
for (const key of used) if (!clips[key] && !SFX_CASTS[key] && !SFX_CALAMITY[key]) throw Error(`No recording ${key}`);
for (const [file, source] of Object.entries({
  sky: 'sky',
  works: 'works',
  signals: 'signals',
  bodies: 'bodies',
  voices: 'voices-en',
  beds: 'landscape',
  score: 'atlas',
})) {
  const channels = Object.values(clips).find((c) => c.file === file).channels;
  const input = `games/bastion3d/src/assets/sfx/sfx-${source}.mp3`;
  const shape = ['-ac', String(channels), '-ar', String(RATE), '-f', 's16le'];
  if (file === 'score') {
    write(`${dst}score.pcm`, footsteps(input, shape, channels));
    continue;
  }
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', input, ...shape, `${dst}${file}.pcm`], {
    windowsHide: true,
  });
}
const moves = {
  'cast-king-heave': KING_PREPARE,
  'cast-king-rush': KING_PREPARE,
  'cast-king-hit': KING_IMPACT,
  'cast-king-crash': KING_IMPACT,
  'cast-king-echo': MIX.heavy,
  'cast-king-summon': MIX.heavy,
  'cast-king-roar': MIX.power,
  'cast-king-nova': MIX.power,
  'cast-weep': MIX.spell,
  'cast-ribs': MIX.spell,
  'cast-harvest': MIX.spell,
  'cast-knell-rise': MIX.spell,
  'cast-knell': MIX.power,
  'cast-rewind-rise': MIX.power,
  'cast-rewind': MIX.power,
  'cast-poison': MIX.heavy,
  'cast-breaker': MIX.heavy,
  'cast-summon': MIX.spell,
};
for (const key of STAG_PULL) moves[key] = STAG_CHARGE;
for (const key of STAG_BLOW) moves[key] = STAG_LAND;
const banks = { sky: SKY_CUES, lord: LORD_CUES, court: COURT_CUES, calamity: CALAMITY_CUES };
for (const [bank, cues] of Object.entries(banks))
  for (const [name, cue] of Object.entries(cues)) moves[`${bank}:${name}`] = cue;
const weapons = ['watcher', 'iron', 'blademaster', 'lichking'].map((name) => WEAPON_SOUND[name]);
const book = {
  rate: RATE,
  units: cast,
  clips,
  cues: MIX,
  mix: SOUNDSCAPE,
  mood: MOOD,
  calls: INVOCATION,
  moves,
  weapons,
  follow: FOLLOW,
  materials: BLD_MATERIAL,
};
write(`${dst}soundscape.json`, JSON.stringify(book));
