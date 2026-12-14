// Fog test per zombie row: the old per-row predicate (fog check every call) against the per-frame flag + fast
// predicate, 3000 rows. Same answers asserted; timing only reported (the fast path skips one fogOn() per row, ~equal
// cost, so a ratio bound is noise under load). Run: npm run bench -- vision.bench.
import { expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { newGame } from '../sim/game.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { HALF } from './grid.ts';
import { VNN, vVisible, zFogFrame, zHiddenByFog, zHiddenByFogFast } from './vision.ts';

const ROWS = 3000;
let hiddenSink = 0;

function setup(): void {
  newGame(1, 1, { ...DEFAULT_MAP, fog: 'on' });
  for (let c = 0; c < VNN; c++) vVisible[c] = c % 2;
  for (let k = 0; k < ROWS; k++)
    zSpawn(0, ((k * 37) % 1000) * 0.002 * HALF - HALF * 0.9, ((k * 91) % 1000) * 0.002 * HALF - HALF * 0.9);
}

const oldPass = (): void => {
  let h = 0;
  for (let i = 0; i < ROWS; i++) h += +zHiddenByFog(i);
  hiddenSink = h;
};
const newPass = (): void => {
  const fog = zFogFrame();
  let h = 0;
  for (let i = 0; i < ROWS; i++) h += +(fog && zHiddenByFogFast(i));
  hiddenSink = h;
};

test('fog predicate over 3000 rows: per-frame flag matches the per-row fog check', async ({ bench }) => {
  setup();
  const oldMs = (await bench('zHiddenByFog x3000', oldPass).run({ time: 1500 })).latency.p50;
  const oldHidden = hiddenSink;
  const newMs = (await bench('zHiddenByFogFast x3000', newPass).run({ time: 1500 })).latency.p50;
  console.log(`old ${oldMs.toFixed(4)} ms, new ${newMs.toFixed(4)} ms per 3000 rows`);
  expect(hiddenSink).toBe(oldHidden);
}, 60_000);
