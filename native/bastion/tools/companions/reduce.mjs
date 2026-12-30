// Reduce the B8 download along its texture seams (thin.mjs). Save a plain intermediate for posing and skin refinement.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, plain, reduce } from './thin.mjs';

const work = process.env.ORIGINALS;
const budget = {
  ossuary: 72000,
  vajra: 62000,
  rider: 34000,
  charger: 70000,
  panther: 48000,
  dragon: 77000,
  swallow: 24000,
  crane: 41000,
  tiger: 53000,
  serpent: 52000,
  kun: 74000,
  elephant: 70000,
  fox: 44000,
  rhino: 64000,
  lance: 9400,
  shell: 22000,
  cleaver: 20000,
  lantern: 13500,
  siegebow: 26000,
  thunderer: 42000,
};

for (const key of process.argv.slice(2)) {
  const path = join(work, `${key}.glb`);
  const { doc, p } = await open(path);
  const record = reduce(p, budget[key]);
  const a = p.getAttribute('POSITION');
  const lo = a.getMin([]);
  const hi = a.getMax([]);
  const bounds = [...lo, ...hi].map((v) => Number(v.toFixed(3)));
  console.log(key, JSON.stringify({ ...record, bounds }));
  const base = join(work, 'posed', key);
  mkdirSync(base, { recursive: true });
  writeFileSync(join(base, 'stats.json'), JSON.stringify({ ...record, bytes: readFileSync(path).length }));
  await plain.write(join(base, 'plain.glb'), doc);
}
