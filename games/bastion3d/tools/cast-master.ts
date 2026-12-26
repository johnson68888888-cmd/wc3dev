// Offline gain staging. Balance each gesture by perceived level, retaining headroom through MP3 encoding.
import { spawnSync } from 'node:child_process';
import { type Mix, RATE } from './cast-mix.ts';

const heavy = new Set([
  'lord:rift',
  'lord:stones',
  'lord:burst',
  'court:walls',
  'court:tail',
  'sky:cannon',
  'sky:crater',
  'sky:cleft',
  'sky:slam',
  'sky:supernova',
  'calamity:maw',
  'calamity:capsize',
  'calamity:firmament',
  'calamity:knell',
  'calamity:seventh',
  'calamity:stormsteel',
  'calamity:banquet',
  'calamity:finale',
  'calamity:twin',
  'calamity:recoil',
  'calamity:discharge',
]);
const quiet = new Set(['calamity:rainsteel', 'calamity:blinkcut', 'calamity:whisk', 'calamity:prise', 'sky:rounds']);

function measure(m: Mix): readonly [number, number] {
  const [left, right] = m.sides;
  const pair = new Float32Array(left.length * 2);
  for (let i = 0; i < left.length; i++) {
    pair[i * 2] = left[i];
    pair[i * 2 + 1] = right[i];
  }
  const input = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-'];
  const scan = ['-af', 'apad=whole_dur=0.4,ebur128=peak=true:framelog=verbose', '-f', 'null', '-'];
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...input, ...scan], {
    input: Buffer.from(pair.buffer),
    encoding: 'utf8',
    windowsHide: true,
  });
  const loudness = Number(/I:\s+(-?[\d.]+) LUFS/.exec(result.stderr)?.[1]);
  const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(result.stderr)?.[1]);
  if (result.status !== 0 || !Number.isFinite(loudness + peak)) throw Error(`Cannot meter clip: ${result.stderr}`);
  return [loudness, peak];
}

/** Accents are short. The limit applies to the whole take and keeps the original attack and decay. */
export function masterCast(key: string, m: Mix, charge: boolean): Mix {
  const [loudness, peak] = measure(m);
  const target = heavy.has(key) ? -16.8 : charge || quiet.has(key) ? -21 : -18.9;
  // Temporary gain matching never lifts room noise over the lower-level cues.
  const scale = 10 ** (Math.min(3, target - loudness, -3.2 - peak) / 20);
  return m.mid((d) => {
    for (let i = 0; i < d.length; i++) d[i] *= scale;
  });
}
