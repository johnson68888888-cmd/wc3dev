// Freeze inputs, verify the rewind and save contact points for the independent renderer.

import { copyFileSync, mkdirSync, writeFileSync as write } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bundle } from '../../scripts/bundle.ts';

const dir = 'shots/duel/';
mkdirSync(`${dir}data`, { recursive: true });
const path = await bundle('experiments/godot-siege/encounter.mjs', 'fight');
copyFileSync(path, `${dir}fight.mjs`);
const game = await import(pathToFileURL(path));
const { data, meta } = game.make();
const json = (o) => JSON.stringify(o, null, 2);
console.log(json(meta.casts), meta.buildings, meta.camp, meta.step, meta.hash);
write(`${dir}battle.bin`, data);
write(`${dir}data/terrain.bin`, game.heights());
console.log('saved', data.length, 'restored', game.reset(data), game.info());
if (game.info().hash !== meta.hash) throw Error('load did not reproduce the starting state');
const poses = [];
for (let i = 0; i <= 140; i++) {
  if (i === 120) meta.six = game.info();
  if (i % 20 === 0) console.log(i, game.info());
  poses.push(
    game
      .kindred()
      .map((m) =>
        game.as(m.hand, () => [
          game.worldX(m.x) - game.G.campX,
          game.worldZ(m.z) - game.G.campZ,
          m.yaw,
          m.clip,
          m.t,
          m.high || 0,
        ]),
      ),
  );
  if (i !== 140) game.advance();
}
const events = game.marks().map((o) => ({ ...o, t: o.t + 7 }));
meta.end = game.info();
meta.events = events.filter((o) => o.t >= -0.01);
meta.poses = poses;
write(`${dir}data/scenario.json`, json(meta));
console.log([...new Set(meta.events.map((o) => o.kind))]);
console.log(
  json(
    meta.events.filter((o) =>
      ['jaws', 'uproot', 'sunder', 'slug', 'echo', 'banquet', 'lane', 'throb', 'cathedral'].includes(o.kind),
    ),
  ),
);
game.reset(data);
for (let i = 0; i < 140; i++) game.advance();
if (game.info().hash !== meta.end.hash) throw Error('diverged');
console.log('Verified 140 steps twice');
