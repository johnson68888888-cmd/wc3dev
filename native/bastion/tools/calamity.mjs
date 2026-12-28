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
/** Clips in the order of the rows, after Idle, Walk, Death, the great move and the ordinary blow. */
const MOVES = {
  K24: ['Rake', 'Cage', 'Knell'],
  N01: ['Rift', 'Quills', 'Starfall', 'Shroud'],
  V12: ['Shower', 'Summon', 'Swap', 'Redden'],
  M33: ['Sweep', 'Spit', 'Siphon', 'Dive', 'Under', 'Breach', 'Frenzy', 'Maul'],
  R01: ['Spikes', 'Ram', 'Overload'],
  N02: ['Pyre', 'Blades', 'Flash', 'Arise'],
  V13: ['Lance', 'Swarm', 'Puppets', 'Unfurl'],
};
const FIRST = { N02: ['Seven', 'Reap', 'N01'], V13: ['Banquet', 'Rip', 'V12'] };
/** A clip that is told by the table of moves under another name. */
const TOLD = { Dive: 'Burrow' };
/** The same poses run faster while the matriarch rages. */
const HASTE = 1.3;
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
    sounds: (noise.chargesFor(id, key) ?? []).map(([t, s]) => [t, s]),
    start,
    frames: Math.ceil(seconds * (hits.length ? (QUICK[id] ?? RATE) : 10)) + 1,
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
const value = { heard, sounds, wide: reign.LONGER.by };
save('rules.jsonl', [
  ...lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:doom"')),
  JSON.stringify({ key: 'core:doom', value }),
]);
console.log(made.map((r) => `${r.key} ${Math.max(...r.lord.clips.map((c) => c.start + c.frames))} poses`).join('\n'));
await server.close();
process.exit(0);
