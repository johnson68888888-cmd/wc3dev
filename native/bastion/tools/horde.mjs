// The fighters of the horde camp as unit rows and one rules row: numbers, moves, clip times and sounds taken from the
// web game, the paths of their fists and blades, and one picture of all their portraits. Run from the repository root
// after changing them there: node native/bastion/tools/horde.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { MIX } from '../../../games/bastion3d/src/data/battle-sound.ts';
import { CROWD, crowdRule, crowdUnits } from './crowd.mjs';
import * as father from './father.mjs';
import * as helpers from './helpers.mjs';
import * as king from './king.mjs';
import { CREED, curve, FRAMES, LOOKS, LORDS, opened } from './lords.mjs';
import { withSounds } from './move-sound.mjs';

const ASSETS = 'games/bastion3d/src/assets/legion/';
const BAKE = 'native/bastion/data/bake/';
const CORE = 'native/bastion/data/core/';
const TROOPS = ['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'S02', 'S04', 'S06', 'E02', 'E04', 'E06', ...LORDS];
/** The two elders, and the units that are one of them. */
const ELDERS = { C01: ['champion'], C02: ['visitor-chief2', 'visitor-chief0', 'visitor-chief1'] };
const HUE = {
  ...{ C01: [1, 0.3, 0.04], C02: [1, 0.5, 0.1] },
  ...{ F02: [1, 0.334, 0.038], F04: [1, 0.035, 0.083], F06: [0.51, 0.184, 1], F08: [0.53, 1, 0.047] },
};
const FOLK = [...TROOPS, ...Object.keys(ELDERS)];
const server = await opened();
const web = (file) => server.ssrLoadModule(`/src/data/${file}.ts`);
const { castPhase } = await server.ssrLoadModule('/src/legion/timing.mjs');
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
const finisher = (id, move, note) =>
  noise.FINISHERS[id].map(([clip, db, prelude, strike]) => {
    const lands = strike !== undefined;
    return [lands ? move.events[strike].time : prelude, note(clip, lands, 10 ** (db / 20)), lands];
  });
/** Wind-up, release and impact of a move (games/bastion3d/src/legion/sound.ts). */
function noises({ id, boss }, move, index) {
  const lead = boss ? MIX.heavy : MIX.blow;
  const hit = boss && move.key !== 'A' ? MIX.crush : lead;
  const note = (clip, cue, scale) => heard(`${clip}@${cue.vol * scale}@${cue.jitter}`);
  if (LORDS.includes(id) && move.key === 'R')
    return finisher(id, move, (clip, lands, db) => note(clip, lands ? hit : lead, db));
  const [wind, release, impact] = noise.GESTURES[id][index];
  const out = wind ? [[0, note(wind, lead, wind.startsWith('ready-') ? 0.76 : 0.38), false]] : [];
  return [...out, ...blows(id, move, { release, impact }, (clip, land, scale) => note(clip, land ? hit : lead, scale))];
}
/** Every blow is heard as it leaves and as it lands, the later ones softer. */
function blows(id, move, { release, impact }, note) {
  const out = [];
  let next = -1;
  let sent = -1;
  for (const e of [...move.events].sort((a, b) => a.time - b.time)) {
    if (e.time < next) continue;
    const at = Math.max(0, e.release ?? e.time - 0.065);
    if (at - sent > 0.16) {
      out.push([round(at), note(release, false, next < 0 ? 0.81 : 0.46), false]);
      sent = at;
    }
    out.push([e.time, note(impact, true, next < 0 ? 0.93 : 0.61), true]);
    next = e.time + (id === 'E06' ? 0.23 : 0.17);
  }
  return out;
}
const plain = ({ time, kind, ...e }) => ({ time, kind, ...e, fix: !!e.fix, single: !!e.single, fire: !!e.fire });
/** A leader strikes where its body says and not where it aimed; only the weaver's threads end at their mark. */
const lordly = (h) => (e) => {
  const arm = h.id !== 'F04' && ['strike', 'fist'].includes(e.kind);
  return { ...plain(e), fix: true, ...(h.id === 'F04' && { along: e.x / h.range }), ...(arm && { near: h.range }) };
};
/** It turns so that the head of its weapon meets the mark. */
const veer = ({ events: [e] }) => (['strike', 'fist'].includes(e.kind) ? round(Math.atan2(e.z, e.x)) : 0);
const boss = (h, m, i) =>
  LORDS.includes(h.id) && {
    look: LOOKS[h.id][i],
    clip: i === 3 && h.id !== 'F02' ? 2 : m.index - 2,
    curve: curve(h.id, m, castPhase),
    veer: veer(m),
    events: m.events.map(lordly(h)),
    ...(h.id === 'F06' && i === 2 && sweep(m)),
  };
/** Two jaws of frost cross over the farthest one in reach. In the web game they pass 3 m behind whoever stands near. */
function sweep(m) {
  const far = Math.max(...m.events.map((e) => e.x));
  return { range: 9.3, pick: true, events: m.events.map((e) => ({ ...plain(e), fix: true, along: round(e.x / far) })) };
}
const deed = (h, m, i) => ({
  name: m.skill.name,
  look: m.fx ?? 'blow',
  clip: m.index === 3 ? 1 : 0,
  seconds: m.duration,
  cd: m.skill.cd ?? 0,
  ...(m.range && { range: m.range }),
  ...(m.near && { near: m.near }),
  ...{ troops: !!m.troops, pick: !!m.pick },
  ...(m.rush && { rush: m.rush }),
  ...{ lift: m.lift ?? [], beat: m.beat ?? [] },
  events: m.events.map(plain),
  sound: noises(h, m, i),
  ...boss(h, m, i),
});
const linear = (hex) =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return round(c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  });
function model(id) {
  const bytes = fs.readFileSync(`${ASSETS + id}.glb`);
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
}
/** Metres of the model at the scale its file is in. */
const shape = (id) => model(id).scenes[0].extras.rigHeight;
/** Seconds of the idle, walk, swing, cast and death. */
function clips(id, names = ['Idle', 'Walk', 'Attack', 'Cast', 'Death']) {
  const { animations, accessors } = model(id);
  return names.map((name) => {
    const { samplers } = animations.find((a) => a.name === name);
    return round(Math.max(...samplers.map((s) => accessors[s.input].max[0])));
  });
}
const kin = FOLK.map((id) => {
  const h = legion.HOST.find((o) => o.id === id);
  const [unit, ...also] = (ELDERS[id] ?? [`horde-${id}`]).map((key) => `core:${key}`);
  return {
    ...{ unit, also, id },
    ...{ height: h.height, range: h.range, sight: id === 'F06' ? 9.3 : h.sight },
    ...{ hue: HUE[id] ?? linear(ranks[id].color), ranged: ranks[id]?.range > 0, double: !!ranks[id]?.double },
    clips: ranks[id]?.durations ?? clips(id),
    ...(FRAMES[id] && { frames: FRAMES[id], creed: CREED[id] }),
    feet: sockets[id].feet,
    moves: h.moves.map((m, i) => deed(h, m, i)),
  };
});
const SORROW = foes.SPECIAL_STATS.father;
/** The first four of his clips in the web's order of a fighter's, then what stands for the cast. */
kin.push(father.kin(SORROW, clips('../models/horde-hero', ['Idle', 'Walk', 'Attack', 'Ribs', 'Die']), heard));
const reign = await web('zombies');
kin.push(
  king.kin(
    { ...reign, stats: reign.ZT[reign.ZTYPE.boss] },
    clips('../models/plague-king', ['Idle', 'Walk', 'Attack', 'Roar', 'Die']),
    heard,
  ),
);
const [{ HELPERS }, girth, voices] = [await web('horde-industry'), await web('girth'), await web('unit-sound')];
const room = (id) => ({ body: girth.BODY[girth.sizeOfJob(id)], reach: girth.REACH[girth.sizeOfJob(id)] });
/** Each grows from one of the crowd, whose numbers it keeps. */
const LIKE = ['core:walker-a', 'core:runner', 'core:fatty'];
const root = lines('units.jsonl').map((l) => JSON.parse(l));
const grown = (id) => root.find((u) => u.key === LIKE[HELPERS[id].type]);
const long = (id, name) => clips(id, [name])[0];
for (const id of helpers.HELPERS)
  kin.push(
    helpers.kin(id, grown(id), room(id), long, heard, [voices.UNIT_SOUNDS[id].attack, voices.UNIT_SOUNDS[id].impact]),
  );
const passive = skills.ELITE_PASSIVE;
const { sunder, bind, pool } = (await web('host-blows')).HOST_AILMENT;
const buildings = lines('buildings.jsonl').map((l) => JSON.parse(l).key);
const crowd = await crowdRule(web, buildings, heard);
// The last cry looks up the unscaled recording by name.
heard('atk-shock');
if (process.argv.includes('--sounds')) {
  save('rules.jsonl', withSounds(lines('rules.jsonl'), 'core:legion', { kin, sounds, crowd }));
  await server.close();
  process.exit(0);
}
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
    icon: ['horde', 4, 4, i],
    ...{ skill: 'core:none', tone: 'moss', warm: false },
  };
}
const helper = (id) => helpers.unit(id, grown(id), room(id), HELPERS[id].name);
/** An elder keeps his row of numbers and gets the body with separate weapon that his moves are made for. */
function elder(u) {
  const id = Object.keys(ELDERS).find((k) => ELDERS[k].includes(u.key.slice(5)));
  if (!id) return u;
  const h = legion.HOST.find((o) => o.id === id);
  const rig = shape(id);
  const scale = round(h.height / rig);
  const gear = legion.HOST_WEAPONS[id] ? [`horde-${id}-weapon0`] : [];
  return {
    ...{ ...u, art: `horde-${id}`, yaw: -Math.PI / 2, stride: h.stride, gear },
    ...{ scale: [scale, scale], height: round(rig), tall: h.height },
  };
}
const own = (key) => key.startsWith('core:horde-') || Object.hasOwn(CROWD, key.slice(5));
const rest = lines('units.jsonl')
  .map((l) => elder(JSON.parse(l)))
  .filter((u) => !own(u.key));
const special = await crowdUnits(web, rest);
save(
  'units.jsonl',
  [...rest, ...TROOPS.map(unit), ...special, father.unit(pattern, SORROW), ...helpers.HELPERS.map(helper)].map((u) =>
    JSON.stringify(u),
  ),
);
/** By unit, clip and name: metres ahead, up and to the left, at even steps of the clip. */
const paths = Object.fromEntries(
  FOLK.map((id) => [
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
for (const id of [father.ID, king.ID, ...helpers.HELPERS]) paths[id] = [{}, {}];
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
