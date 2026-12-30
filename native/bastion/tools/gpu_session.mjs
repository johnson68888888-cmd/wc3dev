// Serialize off-desktop Godot runs, including the temporary window override, with other GPU benchmarks.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

function contents(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function acquire(waitMs) {
  const file = process.env.GPU_BENCH_LOCK || path.resolve('shots/gpu-bench.lock');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const owner = 'Godot QA / ' + process.pid + ' / ' + Date.now();
  const start = performance.now();
  let announced = false;
  while (true) {
    try {
      fs.writeFileSync(file, owner, { flag: 'wx' });
      return { file, owner };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const message = 'GPU lock ' + file + ' held by ' + (contents(file) || 'another process');
      if (performance.now() - start >= waitMs) throw Error('Timeout waiting for ' + message);
      if (!announced) console.log('Waiting for ' + message + '. No measurement while occupied.');
      announced = true;
      await delay(500);
    }
  }
}

export async function withGpuLock(run, waitMs = 600000) {
  const { file, owner } = await acquire(waitMs);
  let intact;
  let result;
  try {
    result = await run();
  } finally {
    intact = contents(file) === owner;
    if (intact) fs.unlinkSync(file);
  }
  if (!intact) throw Error('Lost GPU lock ' + file + ' during measurement');
  return result;
}

// The release engine takes no --path. Either engine opens the project in its working directory.
export function quiet(game, args, options = {}) {
  if (!game) throw Error('Name the game to run.');
  const at = args.indexOf('--path');
  const plain = at >= 0 ? args.toSpliced(at, 2) : args;
  const home = at >= 0 ? { cwd: args[at + 1] } : {};
  const beside = path.join(path.dirname(game), 'BastionGodot');
  const folder = at >= 0 ? args[at + 1] : fs.existsSync(beside) ? beside : path.dirname(game);
  const file = path.join(folder, 'override.cfg');
  const size = ['width', 'height'].map((side) => 'window_' + side + '_override=64');
  const start = ['no_focus=true', 'initial_position_type=0', 'borderless=true'];
  const settings = [...start, ...size].map((line) => 'window/size/' + line);
  const override = '[display]\n' + settings.join('\n') + '\n';
  return withGpuLock(() => {
    fs.writeFileSync(file, override, { flag: 'wx' });
    try {
      const { begin, ...rest } = options;
      begin?.();
      const result = spawnSync(path.resolve(game), plain, { stdio: 'inherit', ...home, ...rest, windowsHide: true });
      if (result.error) throw result.error;
      return result.status ?? 1;
    } finally {
      if (contents(file) === override) fs.unlinkSync(file);
    }
  });
}
