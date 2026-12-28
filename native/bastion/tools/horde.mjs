// The fighters of the horde camp as unit rows and one rules row: numbers, moves, clip times and sounds taken from the
// web game, the paths of their fists and blades, and one picture of all their portraits. Run from the repository root
// after changing them there: node native/bastion/tools/horde.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createServer } from 'vite';
import { CROWD, crowdRule, crowdUnits } from './crowd.mjs';

const ASSETS = 'games/bastion3d/src/assets/legion/';
const BAKE = 'native/bastion/data/bake/';
const CORE = 'native/bastion/data/core/';
const TROOPS = ['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'S02', 'S04', 'S06', 'E02', 'E04', 'E06'];
const server = await createServer({
  root: 'games/bastion3d',
  configFile: 'games/bastion3d/vite.config.ts',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const web = (file) => server.ssrLoadModule(`/src/data/${file}.ts`);
const [legion, foes, noise, skills] = [
  await web('legion'),
  await web('foe-stats'),
  await web('legion-sound'),
  await web('host-skills'),
];
const read = (file) => JSON.parse(fs.readFileSync(`games/bastion3d/src/legion/${file}.json`, 'utf8'));
const [ranks, sockets] = [read('ranks'), read('sockets')];
const lines = (file) =>
  fs
    .readFileSync(CORE + file, 'utf8')
    .trim()
    .split('\n');
const save = (file, rows) => fs.writeFileSync(CORE + file, `${rows.join('\n')}\n`);
const round = (v) => +v.toFixed(4);

const sounds = [];
function heard(clip) {
  if (!sounds.includes(clip)) sounds.push(clip);
  return sounds.indexOf(clip);
}
/** Wind-up, release and impact of a move (games/bastion3d/src/legion/sound.ts). */
function noises(id, move, index) {
  const [wind, release, impact] = noise.GESTURES[id][index];
  const out = wind ? [[0, heard(wind), false]] : [];
  let next = -1;
  let sent = -1;
  for (const e of [...move.events].sort((a, b) => a.time - b.time)) {
    if (e.time < next) continue;
    const at = Math.max(0, e.release ?? e.time - 0.065);
    if (at - sent > 0.16) {
      out.push([round(at), heard(release), false]);
      sent = at;
    }
    out.push([e.time, heard(impact), true]);
    next = e.time + (id === 'E06' ? 0.23 : 0.17);
  }
  return out;
}
const plain = ({ time, kind, ...e }) => ({ time, kind, ...e, fix: !!e.fix, single: !!e.single });
const deed = (id, m, i) => ({
  name: m.skill.name,
  look: m.fx ?? 'blow',
  cast: m.index === 3,
  seconds: m.duration,
  cd: m.skill.cd ?? 0,
  ...(m.range && { range: m.range }),
  ...(m.near && { near: m.near }),
  ...{ troops: !!m.troops, pick: !!m.pick },
  ...(m.rush && { rush: m.rush }),
  ...{ lift: m.lift ?? [], beat: m.beat ?? [] },
  events: m.events.map(plain),
  sound: noises(id, m, i),
});
const linear = (hex) =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return round(c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  });
/** Metres of the model at the scale its file is in. */
function shape(id) {
  const bytes = fs.readFileSync(`${ASSETS + id}.glb`);
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  return doc.scenes[0].extras.rigHeight;
}
const kin = TROOPS.map((id) => {
  const h = legion.HOST.find((o) => o.id === id);
  return {
    unit: `core:horde-${id}`,
    id,
    ...{ height: h.height, range: h.range, sight: h.sight },
    ...{ hue: linear(ranks[id].color), ranged: ranks[id].range > 0, double: ranks[id].double },
    clips: ranks[id].durations,
    feet: sockets[id].feet,
    moves: h.moves.map((m, i) => deed(id, m, i)),
  };
});
const passive = skills.ELITE_PASSIVE;
const { sunder, bind, pool } = (await web('host-blows')).HOST_AILMENT;
const buildings = lines('buildings.jsonl').map((l) => JSON.parse(l).key);
const crowd = await crowdRule(web, buildings, heard);
save('rules.jsonl', [
  ...lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:legion"')),
  JSON.stringify({
    key: 'core:legion',
    value: {
      siege: legion.HOST_SIEGE,
      ail: { sunder, bind, pool },
      passive,
      blades: skills.SOUND_BLADES,
      kin,
      crowd,
      sounds,
    },
  }),
]);

const pattern = JSON.parse(lines('units.jsonl').find((l) => l.startsWith('{"key":"core:fatty"')));
function unit(id, i) {
  const h = legion.HOST.find((o) => o.id === id);
  const s = foes.LEGION_STATS[id];
  const own = `horde-${id}`;
  const rig = shape(id);
  return {
    ...pattern,
    ...{ key: `core:${own}`, art: own, role: id, name: h.name },
    ...{ hp: s.hp, armor: s.armor, body: s.body, damage: s.dmg, bdmg: s.bdmg, speed: s.spd },
    ...{ range: s.range, rate: s.rate, stride: h.stride, yaw: -Math.PI / 2 },
    ...{ shield: `core:${s.armorType}`, attack: `core:${s.atkType}` },
    ...{ scale: [round(h.height / rig), round(h.height / rig)], height: round(rig), tall: h.height },
    gear: legion.HOST_WEAPONS[id] ? [`${own}-weapon0`] : [],
    icon: ['horde', 4, 3, i],
    ...{ skill: 'core:none', tone: 'moss', warm: false },
  };
}
const own = (key) => key.startsWith('core:horde-') || Object.hasOwn(CROWD, key.slice(5));
const rest = lines('units.jsonl')
  .map((l) => JSON.parse(l))
  .filter((u) => !own(u.key));
const special = await crowdUnits(web, rest);
save(
  'units.jsonl',
  [...rest, ...TROOPS.map(unit), ...special].map((u) => JSON.stringify(u)),
);
/** By unit, clip and name: metres ahead, up and to the left, at even steps of the clip. */
const paths = Object.fromEntries(
  TROOPS.map((id) => [
    id,
    ['2', '3'].map((k) =>
      Object.fromEntries(
        Object.entries(sockets[id][k]).map(([n, p]) => [
          n,
          p.filter((_, i) => ((i / 3) | 0) % 2 === 0).map((v) => Math.round(v * 1000)),
        ]),
      ),
    ),
  ]),
);
fs.writeFileSync(`${BAKE}horde-paths.json`, `${JSON.stringify(paths)}\n`);
const inputs = TROOPS.flatMap((id) => ['-i', `${ASSETS + id}.jpg`]);
const cells = TROOPS.map((_, i) => `[${i}:v]scale=256:256:flags=lanczos,format=yuv420p[a${i}]`).join(';');
const tiles = TROOPS.map((_, i) => `[a${i}]`).join('');
const layout = TROOPS.map((_, i) => `${(i % 4) * 256}_${((i / 4) | 0) * 256}`).join('|');
const grid = `${tiles}xstack=inputs=${TROOPS.length}:layout=${layout}`;
execFileSync(
  'ffmpeg',
  ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${cells};${grid}`, '-frames:v', '1', `${BAKE}horde.webp`],
  { windowsHide: true },
);
console.log(kin.map((k) => `${k.unit} ${k.moves.map((m) => m.name).join(' ')}`).join('\n'), sounds.length);
await server.close();
process.exit(0);
