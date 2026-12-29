// Run one off-desktop 4K Ultra session. Publish a baseline only after every pass and the GPU lock are verified.
import fs from 'node:fs';
import path from 'node:path';
import { compare, firstFrames, logProblems, summarize } from './frame_report.mjs';
import { quiet } from './gpu_session.mjs';

const output = path.resolve('shots/frames');
const project = path.resolve(import.meta.dirname, '../out');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

export function options(args) {
  if (!args.length) return {};
  if (args.length === 1 && args[0] === 'first') return { first: true };
  if (args.length === 1 && args[0] === '--save') return { save: true };
  if (args.length === 2 && args[0] === '--against') {
    const base = read(args[1]);
    summarize(base);
    return { base };
  }
  throw Error('Usage: node native/bastion/tools/frames.mjs [first | --save | --against file]');
}

function print(rows) {
  console.log('Scene         mean FPS   P95 ms   P99 ms  main P95   sim P95    calls   triangles    MiB');
  for (const { id, median, slower } of rows) {
    const { fps, p95ms, p99ms, main95ms, sim95ms, draws, triangles, videoMiB } = median;
    const times = [fps, p95ms, p99ms, main95ms, sim95ms].map((n) => n.toFixed(2).padStart(9));
    const counts = [draws, triangles, videoMiB].map((n, i) => n.toFixed(0).padStart([9, 12, 7][i]));
    console.log(id.padEnd(13) + times.join('') + counts.join(''));
    for (const m of slower ?? []) {
      const change = m.percent.toFixed(1) + '%';
      const delta = m.loss.toFixed(3) + ' > measured noise ' + m.spread.toFixed(3);
      console.log('  SLOWER', m.key, change, delta);
    }
  }
}

async function collect(folder, first) {
  const log = path.join(folder, 'godot.log');
  const args = ['--path', project, '--disable-vsync', '--log-file', log, '--', 'qa', folder, 'perf', 'frames'];
  if (first) args.push('first');
  const status = await quiet(path.join(project, 'engine.exe'), args, { timeout: first ? 75000 : 180000 });
  const problems = logProblems(fs.readFileSync(log, 'utf8'), console.warn, first);
  if (status !== 0 || problems.length) {
    throw Error('Godot exit ' + status + ', see ' + log + '\n' + problems.slice(0, 5).join('\n'));
  }
  return read(path.join(folder, 'samples.json'));
}

async function run() {
  const { base, save, first } = options(process.argv.slice(2));
  fs.mkdirSync(output, { recursive: true });
  const folder = fs.mkdtempSync(path.join(output, 'run-'));
  console.log('Run files', folder);
  const data = await collect(folder, first);
  const rows = first ? firstFrames(data) : base ? compare(data, base) : summarize(data);
  const file = path.join(folder, 'frames.json');
  const json = JSON.stringify({ ...data, rows }, null, 2);
  fs.writeFileSync(file, json);
  if (first) {
    console.log('3840x2160 Ultra first appearances on', data.device, 'frames over 20 ms', rows.length);
    console.log('Frame   tick   ms   draw compiles   event');
    for (const r of rows) console.log(r.frame, r.tick, r.ms.toFixed(3), r.compiles, r.event);
    console.log('JSON', file);
    return;
  }
  console.log('3840x2160 Ultra, uncapped, three passes on', data.device);
  print(rows);
  console.log('JSON', file);
  if (save) {
    const baseline = path.join(output, 'baseline.json');
    fs.copyFileSync(file, baseline);
    console.log('Baseline', baseline);
  }
  if (base) {
    const regressions = rows.filter((s) => s.slower.length).length;
    console.log('Scenes slower beyond measured noise', regressions);
    if (regressions) process.exitCode = 1;
  }
}

if (import.meta.main)
  run().catch((error) => {
    console.error('NO VERDICT:', error.message);
    process.exitCode = 2;
  });
