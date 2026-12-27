// Each worker is an independent core process, including its RNGs and command log.
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const all = 'brawl,duel3,duel5,normal,hard,nightmare,coop,towers';
const [folder, rounds = '12', selection = all, map = '0', offset = '0'] = process.argv.slice(2);
if (
  !folder ||
  !Number.isSafeInteger(Number(rounds)) ||
  Number(rounds) <= 0 ||
  ![map, offset].every((x) => /^\d+$/.test(x))
)
  throw Error('Usage: node tools/league.mjs <out> [rounds] [groups] [map-index] [seed-offset]');
const target = resolve(folder);
const root = fileURLToPath(new URL('../', import.meta.url));
const binary = join(root, 'target', 'release', process.platform === 'win32' ? 'bastion-league.exe' : 'bastion-league');
const jobs = [];
for (let i = 0; i < Number(rounds); i++) {
  const rotation = i + Number(offset);
  for (const name of selection.split(',')) {
    if (!/^[a-z0-9]+$/.test(name)) throw Error('Invalid group');
    const seed = (20261227 + rotation * 104729) >>> 0;
    jobs.push({ name, seed, rotation, map });
  }
}
mkdirSync(target, { recursive: true });
writeFileSync(join(target, 'jobs.json'), JSON.stringify(jobs, null, 2));
const rows = [];
async function run() {
  while (jobs.length) {
    const { name, seed, rotation, map } = jobs.shift();
    const out = join(target, `${name}-${seed}`);
    const { stdout, stderr } = await execute(
      binary,
      [join(root, 'out', 'data'), name, String(seed), String(rotation), map, out],
      { windowsHide: true },
    );
    if (stderr) writeFileSync(join(out, 'events.txt'), stderr);
    const row = JSON.parse(stdout);
    rows.push(row);
    console.log(
      name,
      seed,
      'step',
      row.step,
      'wave',
      row.wave,
      'winner',
      row.winner,
      'aiMaxUs',
      row.aiMaxUs,
      'faults',
      row.faults.join(','),
    );
  }
}
await Promise.all(Array.from({ length: Math.max(1, Math.min(3, Math.floor(availableParallelism() / 4))) }, run));
rows.sort((a, b) => a.seed - b.seed || a.group.localeCompare(b.group));
writeFileSync(join(target, 'results.json'), JSON.stringify(rows, null, 2));
for (const group of selection.split(',')) {
  const data = rows.filter((r) => r.group === group);
  console.log(
    group,
    data.length,
    'wins by position',
    data[0].cities.map((_, i) => data.filter((r) => r.cities.find((c) => c.spot === i).won).length),
    'city 1 wins',
    data.filter((d) => d.cities[0].won).length,
    'timeouts',
    data.filter((d) => !d.end).length,
    'waves',
    data.map((d) => d.wave).join('/'),
    'flagged',
    data.filter((d) => d.faults.length).length,
    'aiOver2ms',
    data.filter((d) => d.aiMaxUs > 2000).length,
  );
}
if (rows.some((r) => !r.end || r.faults.length || !Number.isFinite(r.aiMaxUs) || r.aiMaxUs > 2000))
  process.exitCode = 1;
