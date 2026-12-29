// Every move of the five calamities and of the two forms they wake into: clip times, where the claw or blade is at each
// blow, sounds, and the woken forms as units, all taken from the web game. Run from the repository root after changing
// them there: node native/bastion/tools/calamity.mjs, then node native/bastion/tools/doom.mjs to bake the bodies.
import fs from 'node:fs';
import { createServer } from 'vite';

const DIR = 'native/bastion/data/core/';
/** Poses per second of a baked move. The shader draws the moments between two poses. */
const RATE = 12;
/** Swords swing round faster than that. */
const QUICK = { N01: 20, N02: 20 };
const server = await createServer({
  root: 'games/bastion3d',
  configFile: 'games/bastion3d/vite.config.ts',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const web = (file) => server.ssrLoadModule(`/src/data/${file}.ts`);
const [body, natures, noise, wild, reign] = await Promise.all(
  ['calamity', 'calamity-natures', 'calamity-sound', 'calamity-wild', 'calamity-war'].map(web),
);
const [retinue, widow] = await Promise.all(['calamity-retinue', 'calamity-widow'].map(web));
/** Clips in the order of the rows, after Idle, Walk, Death, the great move and the ordinary blow. */
const MOVES = {
  K24: ['Rake', 'Cage', 'Knell', 'Birth'],
  N01: ['Rift', 'Quills', 'Starfall', 'Shroud', 'Birth'],
  V12: ['Shower', 'Summon', 'Swap', 'Redden', 'Birth'],
  M33: ['Sweep', 'Spit', 'Siphon', 'Dive', 'Under', 'Breach', 'Frenzy', 'Maul', 'Birth'],
  R01: ['Spikes', 'Ram', 'Overload', 'Birth'],
  N02: ['Pyre', 'Blades', 'Flash', 'Arise'],
  V13: ['Lance', 'Swarm', 'Puppets', 'Unfurl'],
};
const FIRST = { N02: ['Seven', 'Reap', 'N01'], V13: ['Banquet', 'Rip', 'V12'] };
/** A clip that is told by the table of moves under another name. */
const TOLD = { Dive: 'Burrow' };
/** The same poses run faster while the matriarch rages. */
const HASTE = 1.3;
/** What a lair gives off as it opens (games/bastion3d/src/calamity/heard.ts, blade-fan.ts, wall-break.ts). */
const OPENING = {
  M33: [
    [0.8, 'heave'],
    [1.45, 'heave'],
    [4.5, 'heave'],
  ],
  K24: [
    [0.4, 'portcullis'],
    [2.6, 'capsize'],
  ],
  N01: [
    [0.9, 'shiver'],
    [1.7, 'unveil'],
    [2.35, 'shiver'],
    [4.42, 'thorns'],
    [5.55, 'unveil'],
  ],
  V12: [
    [0.02, 'breach'],
    [0.3, 'recall'],
    [1.15, 'splash'],
    [2.05, 'unveil'],
    [4.95, 'whisk'],
    [5.75, 'shatter'],
  ],
  R01: [
    [0.02, 'clutch'],
    [0.5, 'toll'],
    [1.12, 'portcullis'],
    [1.72, 'breach'],
    [2.05, 'vanish'],
    [5.4, 'grasp'],
  ].concat([2.7, 2.95, 3.2].map((t) => [t, 'rap'])),
};
const round = (v) => +v.toFixed(4);
const lines = (file) =>
  fs
    .readFileSync(DIR + file, 'utf8')
    .trim()
    .split('\n');
const save = (file, rows) => fs.writeFileSync(DIR + file, `${rows.join('\n')}\n`);

function clip(id, key, start) {
  const move = natures.NATURES[id].moves[TOLD[key] ?? key];
  const { seconds, stride, hits = [], at = [] } = body.calamityClip(id, key);
  return {
    key,
    seconds,
    ...(stride && { stride }),
    hits,
    at: hits.map((_, k) => at[k] ?? at.at(-1) ?? [0, 0, 0]),
    ...(move && { name: move.name, note: move.note, wait: move.wait }),
    sounds: [...(noise.chargesFor(id, key) ?? []), ...(key === 'Birth' ? OPENING[id] : [])]
      .map(([t, s]) => [t, s])
      .sort((a, b) => a[0] - b[0]),
    start,
    frames: Math.ceil(seconds * (hits.length ? (key === 'Birth' ? RATE : (QUICK[id] ?? RATE)) : 10)) + 1,
  };
}
/** Extra clips after `list`, whose poses end the atlas so far. */
function extend(id, list) {
  let from = Math.max(...list.map((c) => c.start + c.frames));
  for (const key of MOVES[id]) {
    const last = list.at(-1);
    if (key === 'Under') {
      list.push({ key, seconds: 0.5, hits: [], at: [], sounds: [], start: last.start + last.frames - 1, frames: 1 });
      continue;
    }
    if (key === 'Maul') {
      const bite = list.find((c) => c.key === 'Bite');
      const quick = (t) => round(t / HASTE);
      list.push({
        ...bite,
        key,
        seconds: quick(bite.seconds),
        hits: bite.hits.map(quick),
        sounds: bite.sounds.filter(([, s]) => s === 'snarl').map(([t, s]) => [quick(t), s]),
      });
      continue;
    }
    const c = clip(id, key, from);
    from += c.frames;
    list.push(c);
  }
  return list;
}
const rows = lines('units.jsonl').map(JSON.parse);
const made = [];
for (const id of Object.keys(MOVES)) {
  let row = rows.find((u) => u.key === `core:${id}`);
  const n = natures.NATURES[id];
  if (FIRST[id]) {
    const [great, blow, before] = FIRST[id];
    const from = rows.find((u) => u.key === `core:${before}`);
    row = structuredClone({
      ...from,
      key: `core:${id}`,
      art: id,
      role: id,
      name: n.name,
      icon: [...from.icon.slice(0, 3), from.icon[3] + 1],
    });
    delete row.drill;
    delete row.simultaneous;
    const { scale } = n;
    row.stride = round(body.calamityClip(id, 'Walk').stride * scale);
    row.speed = round(n.speed * scale);
    row.height = round(n.tall);
    row.range = round(n.close * scale);
    row.rate = wild.FIEND_STATS[id].rate;
    row.lord.turn = n.turn;
    row.lord.rest = n.rest;
    row.lord.gear = id === 'N02' ? ['W03-N02'] : [];
    let start = 0;
    row.lord.clips = ['Idle', 'Walk', 'Death', great, blow].map((key) => {
      const c = clip(id, key, start);
      start += c.frames;
      return c;
    });
    row.lord.after = `core:${before}`;
  }
  row.lord.clips = extend(id, row.lord.clips.slice(0, 5));
  made.push(row);
}
const own = new Set(made.map((r) => r.key));
const kept = rows.filter((r) => !own.has(r.key) || !FIRST[r.key.slice(5)]);
save(
  'units.jsonl',
  [...kept.map((r) => made.find((m) => m.key === r.key) ?? r), ...made.filter((r) => FIRST[r.key.slice(5)])].map((r) =>
    JSON.stringify(r),
  ),
);

// Those who step out of the widow's coffins, and the coffins, as units anybody can strike.
const pattern = kept.find((u) => u.key === 'core:fatty');
const RETINUE = { R22: 'blood-warlock', R25: 'blood-headsman', R21: 'blood-guard' };
const ARMS = { R21: ['R24'], R25: ['R26'] };
const CELLS = ['R21', 'R22', 'R25', 'coffin'];
function servant(id) {
  const s = wild.FIEND_STATS[id];
  const { scale } = natures.NATURES.V12;
  const box = id === 'coffin';
  const tall = box ? s.sc : 2.2;
  return {
    ...pattern,
    ...{ key: `core:${RETINUE[id] ?? 'blood-coffin'}`, art: box ? 'R23' : id, role: id, name: s.name },
    ...{ hp: s.hp, armor: s.armor, body: s.body, damage: s.dmg, bdmg: s.dmg, speed: s.spd },
    ...{ range: s.range, rate: s.rate || 1, yaw: -Math.PI / 2 },
    stride: box ? 1 : round(body.calamityClip(id, 'Walk').stride * scale),
    ...{ shield: `core:${s.armorType}`, attack: `core:${s.atkType}` },
    ...{ scale: [scale, scale], height: round(tall / scale), tall },
    gear: ARMS[id] ?? [],
    icon: ['retinue', 4, 2, CELLS.indexOf(id)],
    ...{ skill: 'core:none', tone: 'moss', warm: false, scalesWithWaves: false },
  };
}
const retained = ({ key }) => key !== 'core:blood-coffin' && !Object.values(RETINUE).includes(key.slice(5));
save('units.jsonl', [
  ...lines('units.jsonl').filter((l) => retained(JSON.parse(l))),
  ...CELLS.map((id) => JSON.stringify(servant(id))),
]);
const act = (id, key) => {
  const { seconds, hits = [] } = body.calamityClip(id, key);
  return { seconds, hits };
};
/** In the order they stand in, from her left to her right. */
const servants = widow.SUMMON.who.map((id) => {
  const { reach, share, wait, skill, from } = retinue.SERVITORS[id];
  return {
    ...{ unit: `core:${RETINUE[id]}`, reach, share, wait, skill, from },
    ...{ strike: act(id, 'Strike'), feat: act(id, 'Feat') },
    ...{ emerge: act(id, 'Emerge').seconds, fall: act(id, 'Death').seconds },
  };
});

// What is heard of each sign, and when: names of the signs as the rules know them.
const sounds = [];
const index = (s) => {
  if (!sounds.includes(s)) sounds.push(s);
  return sounds.indexOf(s);
};
const signs = fs.readFileSync('native/bastion/src/deeds/doom/mod.rs', 'utf8').match(/pub enum Sign \{([^}]*)\}/)[1];
const heard = {};
for (const name of signs.match(/\b[A-Z]\w+/g).map((s) => s.toLowerCase())) {
  const list = noise.CALAMITY_BLOWS[name];
  if (list) heard[name] = list.map(([t, s]) => [round(t), index(`calamity:${s}`)]);
}
const value = { heard, sounds, wide: reign.LONGER.by, servants };
save('rules.jsonl', [
  ...lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:doom"')),
  JSON.stringify({ key: 'core:doom', value }),
]);
console.log(made.map((r) => `${r.key} ${Math.max(...r.lord.clips.map((c) => c.start + c.frames))} poses`).join('\n'));
await server.close();
process.exit(0);
