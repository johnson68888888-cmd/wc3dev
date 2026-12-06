// DESIGN.md's numbers match the data table, so the design doc cannot drift from the game.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GAME } from './data/game.ts';

const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');

test('DESIGN.md rules state the numbers in data/game.ts', () => {
  const G = GAME;
  expect(md).toContain(`边长 ${G.arena * 2} 米`);
  expect(md).toContain(
    `碰到金币得 ${G.coinScore} 分，每 ${G.spawnEvery} 秒刷新一枚（最多 ${G.coinsMax} 枚），${G.duration} 秒一局`,
  );
});
