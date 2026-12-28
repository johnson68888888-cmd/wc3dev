// Unit voices, footsteps, landscape beds and music: the web game's own recordings as plain PCM plus one table of cuts.
import { execFileSync } from 'node:child_process';
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { SFX_ATLAS } from '../../../games/bastion3d/src/assets/sfx/sfx-atlas.ts';
import { SFX_BODIES } from '../../../games/bastion3d/src/assets/sfx/sfx-bodies.ts';
import { SFX_COMBAT } from '../../../games/bastion3d/src/assets/sfx/sfx-combat.ts';
import { SFX_LANDSCAPE } from '../../../games/bastion3d/src/assets/sfx/sfx-landscape.ts';
import { SFX_SIGNALS } from '../../../games/bastion3d/src/assets/sfx/sfx-signals.ts';
import { SFX_VOICES_EN } from '../../../games/bastion3d/src/assets/sfx/sfx-voices-en.ts';
import { INVOCATION, MIX } from '../../../games/bastion3d/src/data/battle-sound.ts';
import { MOOD } from '../../../games/bastion3d/src/data/music.ts';
import { SOUNDSCAPE } from '../../../games/bastion3d/src/data/soundscape.ts';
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
  return { name, ...UNIT_SOUNDS[name] };
}
const cast = units.map(voice);
const clips = {};
const rules = read('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const { sounds } = rules.find((r) => r.key === 'core:legion').value;
// A sound of the horde may carry its loudness: `atk-rock@0.28`.
const blows = sounds.map((s) => s.split('@')[0]);
const used = new Set([...cast.flatMap((u) => [u.step, u.wound, u.die, u.attack]), ...blows]);
function take(file, atlas, channels, wants) {
  for (const [key, cuts] of Object.entries(atlas)) if (wants(key)) clips[key] = { file, channels, cuts };
}
const named = (key) => /^unit-.*-(select|order)$/.test(key) && cast.some((u) => key.startsWith(`unit-${u.name}-`));
take('combat', SFX_COMBAT, 1, (k) => used.has(k));
take('bodies', SFX_BODIES, 1, (k) => used.has(k) || named(k));
take('voices', SFX_VOICES_EN, 1, () => true);
take('beds', SFX_LANDSCAPE, 2, () => true);
take('score', SFX_ATLAS, 2, (k) => /^(music|step):/.test(k));
for (const key of used) if (!clips[key]) throw Error(`No recording ${key}`);
// The one signal the panel has not got: a calamity takes its second form.
const [from, long] = SFX_SIGNALS['cue-wake'][0];
clips['cue-wake'] = { file: 'wake', channels: 1, cuts: [[0, long]] };
execFileSync(
  'ffmpeg',
  [
    ...['-loglevel', 'error', '-y', '-ss', String(from), '-t', String(long)],
    ...['-i', 'games/bastion3d/src/assets/sfx/sfx-signals.mp3', '-ac', '1', '-ar', String(RATE), '-f', 's16le'],
    `${dst}wake.pcm`,
  ],
  { windowsHide: true },
);
for (const [file, source] of Object.entries({
  bodies: 'bodies',
  voices: 'voices-en',
  beds: 'landscape',
  score: 'atlas',
})) {
  const channels = Object.values(clips).find((c) => c.file === file).channels;
  const input = `games/bastion3d/src/assets/sfx/sfx-${source}.mp3`;
  const shape = ['-ac', String(channels), '-ar', String(RATE), '-f', 's16le'];
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', input, ...shape, `${dst}${file}.pcm`], {
    windowsHide: true,
  });
}
write(
  `${dst}soundscape.json`,
  JSON.stringify({ rate: RATE, units: cast, clips, cues: MIX, mix: SOUNDSCAPE, mood: MOOD, calls: INVOCATION }),
);
