// Serialize GPU measurements with other independent local measurements. Preserve all foreign locks.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const lock = process.env.GPU_BENCH_LOCK || path.resolve('shots/gpu-bench.lock');
const owner = `Godot siege / ${process.pid}`;
fs.writeFileSync(lock, owner, { flag: 'wx' });
try {
  const r = spawnSync(process.argv[2], process.argv.slice(3), { stdio: 'inherit', windowsHide: true });
  if (r.error) throw r.error;
  process.exitCode = r.status ?? 1;
} finally {
  if (fs.readFileSync(lock, 'utf8') === owner) fs.unlinkSync(lock);
}
