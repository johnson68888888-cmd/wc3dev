// Check state equivalence without assuming identical transcendentals in different JS runtimes.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as game from '../../shots/duel/fight.mjs';

const dir = 'shots/duel/';
const page = JSON.parse(read(`${dir}page-end.json`));
const meta = JSON.parse(read(`${dir}data/scenario.json`));
const browser = JSON.parse(read(`${dir}browser-hashes.json`));
const stats = { browser, step: meta.six.step, start: meta.hash, node: meta.six.hash, fields: 0, maxAbs: 0, field: '' };
function compare(a, b, key) {
  if (typeof a !== typeof b) throw Error(key);
  if (a !== null && typeof a === 'object') {
    if (Array.isArray(a) !== Array.isArray(b)) throw Error(key);
    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) throw Error(`Different size ${key}`);
    for (const name of keys) compare(a[name], b[name], `${key}.${name}`);
    return;
  }
  stats.fields++;
  if (a === b) return;
  if (typeof a !== 'number' || Math.abs(a - b) > 1e-7) throw Error(`Mismatch ${key}`);
  if (Math.abs(a - b) > stats.maxAbs) {
    stats.field = key;
    stats.maxAbs = Math.abs(a - b);
  }
}
if (game.reset(read(`${dir}battle.bin`)) !== stats.start) throw Error('Unexpected save');
for (let i = 0; i < 120; i++) game.advance();
if (game.info().hash !== stats.node) throw Error('Invalid simulation');
const snapshot = JSON.parse(JSON.stringify(game.saveGame(), (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
compare(snapshot, page, '');
console.log(stats);
write(`${dir}verify.json`, JSON.stringify(stats, null, 2));
