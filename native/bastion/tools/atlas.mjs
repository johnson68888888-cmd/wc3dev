// Run the layout converter separately to keep its simulation state out of the rule exporter.
import { mkdirSync, writeFileSync as write } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bundle } from '../../../scripts/bundle.ts';

const dir = 'native/bastion/out/data/';
mkdirSync(dir, { recursive: true });
const { atlas, frontier } = await import(pathToFileURL(await bundle('native/bastion/tools/lands.mjs', 'lands')));
// A 5-tap tent smooths the coarse game shoreline without moving the pathfinding grid.
function sweep(a, b, n, stride) {
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const q = stride === 1 ? x : y;
      const idx = (y * n + x) * 4;
      const at = (j) => Math.min(n - 1, Math.max(0, q + j)) - q;
      const left = at(-1) * 4 * stride;
      const right = at(1) * 4 * stride;
      const start = at(-2) * 4 * stride;
      const end = at(2) * 4 * stride;
      for (let i = idx; i < idx + 4; i++)
        b[i] = (a[i + start] + 4 * a[i + left] + 6 * a[i] + 4 * a[i + right] + a[i + end] + 8) >> 4;
    }
}
function soil(grid) {
  const n = Math.sqrt(grid.length / 4);
  let a = new Uint8Array(grid.length);
  let b = new Uint8Array(grid.length);
  for (let i = 0; i < grid.length; i += 4) {
    a[i] = grid[i] === 3 ? 255 : 0;
    a[i + 1] = grid[i] === 4 ? 255 : 0;
    a[i + 2] = grid[i] === 1 ? 255 : 0;
    a[i + 3] = grid[i + 2] & 1 ? 255 : 0;
  }
  for (const stride of [1, n]) {
    sweep(a, b, n, stride);
    [a, b] = [b, a];
  }
  return a;
}
write(`${dir}frontier.json`, JSON.stringify(frontier));
const entries = atlas((id, buffers, meta) => {
  write(`${dir + id}.soil`, soil(buffers[0]));
  write(`${dir + id}.land`, Buffer.concat(buffers));
  write(`${dir + id}.json`, meta);
});
write(`${dir}maps.json`, JSON.stringify(entries));
for (const m of entries) console.log(m.name, m.n, m.home, m.trunks);
