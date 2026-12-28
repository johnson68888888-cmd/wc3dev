// Export a native skill capture with synchronized stereo effects, chapter markers and optional cuts.
// node native/bastion/tools/skill-reel.mjs <takes folder> <film.mp4> [full|cut|tide|...] [1080|2160]
import { spawnSync } from 'node:child_process';
import { closeSync, fstatSync, openSync, readFileSync as read, readSync, writeFileSync as write } from 'node:fs';
import { join } from 'node:path';

const [dir, output, mode = 'full', height = '1080'] = process.argv.slice(2);
if (!dir || !output || !['1080', '2160'].includes(height))
  throw Error('Expected a capture directory, MP4 path, edit and size.');
const { casts } = JSON.parse(read('native/bastion/client/skills/casts.json'));
const rows = read(join(dir, 'takes.csv'), 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [key, first, count, rate] = line.split(',');
    return { key, first: Number(first), count: Number(count), rate: Number(rate) };
  });
const fps = rows[0].rate;
const hz = 32000;
const toSamples = (frame) => Math.round((frame * hz) / fps);
// In and duration at 60 Hz. No time stretches, including at the transitions.
function section({ key, first, count, rate }) {
  const [offset, length] = mode === 'cut' ? casts[key].cut.map((n) => Math.round((n * fps) / 60)) : [0, count];
  if (rate !== fps || count !== Math.ceil(casts[key].life * fps) || offset + length > count)
    throw Error(`Wrong capture timing for ${key}`);
  const wav = read(`native/bastion/out/data/skill-${key}.wav`);
  if (wav.readUInt32LE(24) !== hz || wav.readUInt16LE(22) !== 2 || wav.readUInt16LE(34) !== 16)
    throw Error('Expected stereo 16-bit PCM.');
  return { key, start: first + offset, length, pcm: wav.subarray(44 + 4 * toSamples(offset)) };
}
const takes = rows.filter(({ key }) => mode === 'full' || mode === 'cut' || key === mode).map(section);
if (takes.length !== (['full', 'cut'].includes(mode) ? Object.keys(casts).length : 1))
  throw Error('Missing take or unknown key.');
// Godot writes baseline JPEGs. Reject a missing frame, truncated take or OS-clamped viewport before encoding.
const header = Buffer.alloc(512);
const startOfFrame = Buffer.from([0xff, 0xc0]);
function checkFrame(index) {
  const file = join(dir, `v${String(index).padStart(4, '0')}.jpg`);
  const fd = openSync(file, 'r');
  try {
    const n = readSync(fd, header, 0, header.length, 0);
    const at = header.indexOf(startOfFrame);
    if (at < 0 || at + 9 > n || header.readUInt16BE(0) !== 0xffd8) throw Error(`Invalid frame ${file}`);
    const h = header.readUInt16BE(at + 5);
    const w = header.readUInt16BE(at + 7);
    const end = fstatSync(fd).size - 2;
    if (readSync(fd, header, 0, 2, end) !== 2 || header.readUInt16BE(0) !== 0xffd9)
      throw Error(`Truncated frame ${file}`);
    if (w * 9 !== h * 16 || h < Number(height))
      throw Error(`Capture ${w}x${h} cannot supply ${height}p at 16:9 in ${file}`);
    return h;
  } finally {
    closeSync(fd);
  }
}
const inputSize = checkFrame(takes[0].start);
for (const { start, length } of takes) {
  for (let i = start; i < start + length; i++)
    if (checkFrame(i) !== inputSize) throw Error(`Resolution change at frame ${i}`);
}
const total = takes.reduce((n, t) => n + t.length, 0);
const audio = Buffer.alloc(toSamples(total) * 4);
const meta = [';FFMETADATA1', `title=${takes.length === 1 ? casts[mode].name : '尸潮孤城 · 技能仓库'}`];
let cursor = 0;
for (const { key, length, pcm } of takes) {
  const start = toSamples(cursor);
  const span = Math.min(toSamples(cursor + length) - start, pcm.length / 4);
  for (let i = 0; i < span; i++) {
    const fade = mode === 'cut' ? Math.min(1, i / (hz * 0.012), (span - 1 - i) / (hz * 0.061)) : 1;
    for (const channel of [0, 2])
      audio.writeInt16LE(Math.round(pcm.readInt16LE(4 * i + channel) * fade), 4 * (start + i) + channel);
  }
  meta.push('[CHAPTER]', `TIMEBASE=1/${fps}`, `START=${cursor}`, `END=${cursor + length}`, `title=${casts[key].name}`);
  cursor += length;
}
const chapters = join(dir, `chapters-${mode}.ffmeta`);
write(chapters, `${meta.join('\n')}\n`);
const first = takes[0].start;
const last = takes.at(-1);
const terms = takes.map(({ start, length }) => `between(n,${start - first},${start - first + length - 1})`);
const select = mode === 'cut' ? `select='${terms.join('+')}',setpts=N/(${fps}*TB),` : '';
const size = `${height === '2160' ? '3840' : '1920'}:${height}`;
const filter = `${select}scale=${size}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
const args = [
  '-v',
  'error',
  '-nostdin',
  '-xerror',
  '-n',
  '-framerate',
  String(fps),
  '-start_number',
  String(first),
  '-t',
  String((last.start + last.length - first) / fps),
  '-i',
  join(dir, 'v%04d.jpg'),
  '-f',
  's16le',
  '-ar',
  String(hz),
  '-ac',
  '2',
  '-i',
  'pipe:0',
  '-f',
  'ffmetadata',
  '-i',
  chapters,
  '-map',
  '0:v',
  '-map',
  '1:a',
  '-map_metadata',
  '2',
  '-map_chapters',
  '2',
  '-vf',
  filter,
  '-c:v',
  'libx264',
  // The comparison player seeks both cuts by frame. Limit the rewind to a tenth of a second.
  ...(mode === 'cut' ? ['-g', String(Math.max(1, Math.round(fps / 10)))] : []),
  '-threads',
  '10',
  '-crf',
  height === '2160' ? '16' : '14',
  '-preset',
  'fast',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-af',
  'aresample=48000',
  '-c:a',
  'aac',
  '-b:a',
  '256k',
  '-movflags',
  '+faststart',
  output,
];
const run = spawnSync('ffmpeg', args, { input: audio, stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
if (run.error) throw run.error;
if (run.status !== 0) throw Error(`FFmpeg failed for ${mode}`);
console.log(mode, `${total} frames`, `${total / fps} seconds`, output);
