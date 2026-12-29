// The machines of the sky forge as one rules row, and the ascended emperor as a unit: numbers, clip times and where the
// fist or muzzle is at each beat, taken from the web game. Run from the repository root after changing them there:
// node native/bastion/tools/sky.mjs
import fs from 'node:fs';
import { createServer } from 'vite';
import { ascended } from './ascended.mjs';
import { withYard, yard } from './sky-yard.mjs';

const DIR = 'native/bastion/data/core/';
/** Poses per second of a baked move. The shader draws the moments between two poses. */
const RATE = 10;
const server = await createServer({
  root: 'games/bastion3d',
  configFile: 'games/bastion3d/vite.config.ts',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const web = (file) => server.ssrLoadModule(`/src/data/${file}.ts`);
const hired = fs.readFileSync(`${DIR}units.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const [units, boss, noise] = [await web('sky-units'), await web('sky-boss'), await web('sky-sound')];
const [grid, war] = [await web('sky-grid'), await web('sky-war')];
const sounds = noise.SKY_SOUNDS.map((s) => `sky:${s}`);
const index = (s) => sounds.indexOf(`sky:${s}`);
const ROLES = {
  U01: 'Guard',
  U02: 'Falcon',
  U03: 'Wolf',
  U04: 'Healer',
  U05: 'Scorpion',
  U06: 'Arbiter',
  U07: 'Titan',
  U08: 'Drake',
  J2: 'Emperor',
  J3: 'Ascended',
};
const HANDS = ['U01', 'U06', 'U07', 'J2', 'J3'];
const MOVES = {
  U05: ['AttackL', 'Shot', 'Skill'],
  U08: ['Breath', 'Skill'],
  J2: ['AttackL', 'Clap', 'Breath', 'Cannon', 'Wake', 'Ascend', 'Sleep'],
  J3: ['AttackL', 'Dive', 'Verdict', 'Invert', 'End', 'Born'],
};
const round = (v) => +v.toFixed(4);
const machines = Object.entries(ROLES).map(([id, role]) => {
  const u = units.UNIT[id];
  let base = 80;
  const has = (name) => {
    try {
      return !!units.unitClip(id, name);
    } catch {
      return false;
    }
  };
  const clip = (act) => {
    const { seconds, hits = [], at = [] } = units.unitClip(id, act);
    const frames = act === 'Attack' ? 20 : act === 'Sleep' ? 8 : Math.ceil(seconds * RATE) + 1;
    const out = {
      act,
      seconds,
      hits,
      at: hits.map((_, k) => (at[k] ?? at[0] ?? [1, 1, 0]).map(round)),
      dash: (units.DASH[id]?.[act] ?? []).map(([from, to, way]) => ({ from, to, way: way === 'mark' ? null : way })),
      base: act === 'Attack' ? 20 : base,
      frames,
      sound: (noise.SKY_MOVES[id]?.[act] ?? []).map(([t, s]) => [t, index(s)]),
    };
    if (act !== 'Attack') base += frames;
    return out;
  };
  const { body, high, reach, rest, wait, cast } = u;
  return {
    unit: `core:visitor-${id}`,
    hire: id === 'J3' ? 'core:hire-sky-ascended' : (hired.find((u) => u.copy === id)?.key ?? null),
    role,
    ...{ body, high, reach, rest, wait, cast },
    hands: HANDS.includes(id),
    clips: ['Attack', ...(MOVES[id] ?? ['AttackL', 'Skill'])].filter(has).map(clip),
    great: (boss.MOVES[id] ?? []).map((m) => [m.clip, m.near]),
  };
});
const snake = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'number'));
const heard = Object.fromEntries(
  Object.entries(noise.SKY_NOTES).map(([kind, rows]) => [
    kind,
    rows.map(([over, s]) => [Math.max(over, -1e9), s ? index(s) : null]),
  ]),
);
const mends = fs
  .readFileSync(`${DIR}units.jsonl`, 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
  .filter((u) => (u.copy ?? u.key.replace('core:visitor-', '')) in units.UNIT)
  .map((u) => u.key);
const value = {
  mend: units.MEND,
  crown: units.CROWN,
  turns: boss.TURNS,
  swap: boss.SWAP,
  verdict: snake(boss.VERDICT),
  invert: snake(boss.INVERT),
  end: snake(boss.END),
  cannon: snake(boss.CANNON),
  starfall: snake(boss.STARFALL),
  ...{ machines, sounds, heard, yard: yard(grid, war, noise, index, mends) },
};
const lines = (file) =>
  fs
    .readFileSync(DIR + file, 'utf8')
    .trim()
    .split('\n');
const save = (file, rows) => fs.writeFileSync(DIR + file, `${rows.join('\n')}\n`);
save('rules.jsonl', [
  ...lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:sky"')),
  JSON.stringify({ key: 'core:sky', value }),
]);
save('buildings.jsonl', withYard(lines('buildings.jsonl'), grid));
// His second body is a unit of its own that nobody can place: he becomes it.
const rows = lines('units.jsonl').filter((l) => !l.startsWith('{"key":"core:visitor-J3"'));
const first = JSON.parse(rows.find((l) => l.startsWith('{"key":"core:visitor-J2"')));
const u = units.UNIT.J3;
const seconds = units.unitClip('J3', 'Attack').seconds;
const last = {
  ...first,
  ...{ key: 'core:visitor-J3', art: 'visitor-J3', role: 'visitor-J3', id: 'J3', name: u.name },
  ...{ hp: u.hp, armor: u.armor, body: u.body, damage: u.dmg, bdmg: u.dmg, speed: u.spd, range: u.body + u.reach },
  rate: round(seconds + u.rest),
  stride: round(units.unitClip('J3', 'Walk').stride ?? 6),
  height: round((first.height * u.tall) / units.UNIT.J2.tall),
};
const soldier = { key: 'core:hire-sky-ascended', role: 'sky-ascended', body: 'core:visitor-J3' };
save('units.jsonl', ascended([...rows, JSON.stringify(last)], 'core:hire-sky-emperor', [soldier]));
console.log(machines.map((m) => `${m.unit} ${m.clips.at(-1).base + m.clips.at(-1).frames}`).join('\n'));
await server.close();
process.exit(0);
