// The arcane court as one rules row, and the master's two later forms as units: numbers, clip times and where the head
// of the weapon is at each beat, taken from the web game. Run from the repository root after changing them there:
// node native/bastion/tools/arcane.mjs
import fs from 'node:fs';
import { createServer } from 'vite';
import { ascended } from './ascended.mjs';
import { withSounds } from './move-sound.mjs';

/** Her later forms in the player's pay. */
const HIRED = { S03A: 'core:hire-arcane-goddess', S07: 'core:hire-arcane-empress' };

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
const [court, noise, wild] = [await web('arcane'), await web('arcane-sound'), await web('arcane-wild')];
const IDS = {
  F1: 'Witch',
  S03A: 'Goddess',
  S07: 'Empress',
  E01S: 'Pyre',
  E02R: 'Frost',
  E03R: 'Archon',
  E04R: 'Thunder',
  E05R: 'Weaver',
  U01: 'Flame',
  U02: 'Storm',
  U03: 'Rime',
  U04: 'Archer',
  U05: 'Rune',
  U06: 'Dawn',
};
/** The signs of what is thrown and of whom it meets are one word here. */
const SIGNS = fs.readFileSync('native/bastion/src/deeds/arcane/realm.rs', 'utf8').match(/pub enum Sign \{([^}]*)\}/)[1];
const known = new Set(SIGNS.match(/\w+/g).map((s) => s.toLowerCase()));
const sounds = [];
const index = (note) => {
  const { vol, jitter } = noise.arcaneCue(note);
  const key = `${note[0]}@${vol}@${jitter}`;
  if (!sounds.includes(key)) sounds.push(key);
  return sounds.indexOf(key);
};
const round = (v) => +v.toFixed(4);
const units = fs.readFileSync(`${DIR}units.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const kin = Object.entries(IDS).map(([key, id]) => {
  const { body, high, tall, rest } = court.KIN[key];
  const moves = court.MAGE_MOVES[key];
  let base = 80;
  const names = [...moves.map((m) => m.clip), ...(key === 'F1' ? ['Change'] : []), ...(key === 'S07' ? ['Arise'] : [])];
  if (key === 'S03A') names.push('Change', 'Arise');
  const clips = names.map((act) => {
    const { seconds, hits = [], tip = [] } = court.mageClip(key, act);
    const frames = act === 'Attack' ? 20 : Math.ceil(seconds * RATE) + 1;
    const out = {
      act,
      seconds,
      hits,
      at: hits.map((_, k) => (tip[k] ?? [body + 0.4, high, 0.25]).map(round)),
      base: act === 'Attack' ? 20 : base,
      frames,
      sound: (noise.ARCANE_MOVES[`${key}.${act}`] ?? []).map(([t, n]) => [t, index(n)]),
    };
    if (act !== 'Attack') base += frames;
    return out;
  });
  return {
    unit: `core:visitor-arc-${key}`,
    hire: HIRED[key] ?? units.find((u) => u.copy === `arc-${key}`)?.key ?? null,
    id,
    ...{ body, high, tall, rest },
    moves: moves.map((m) => ({ act: m.clip, cast: m.cast, wait: m.wait, great: !!m.great })),
    clips,
  };
});
const heard = {};
for (const kind of [...known].sort()) {
  const web = kind.replace(/^hit/, 'hit-').replace(/^castt/, 'cast-T');
  const note = noise.arcaneNote(web, 0);
  if (note) heard[kind] = index(note);
}
const [{ SPIRE }, { SPIRE_TABLE }] = [await web('arcane-lab'), await web('arcane-spires')];
const TOWERS = { T01: 'Spring', T02: 'Ember', T03: 'Storm', T04: 'Rime', T05: 'Lance', T06: 'Barrier', T07: 'Doom' };
const towers = Object.entries(SPIRE_TABLE).map(([key, { spire }]) => {
  const { range, size, every, windup, top, ahead } = SPIRE[spire.id];
  return {
    ...{ site: `core:${key}`, id: TOWERS[spire.id], ground: range, size, every, windup, top, ahead },
    ...{ holds: 'arcane-college', master: spire.master ? 'arcane-lord' : null },
  };
});
const lines = (file) =>
  fs
    .readFileSync(DIR + file, 'utf8')
    .trim()
    .split('\n');
const save = (file, rows) => fs.writeFileSync(DIR + file, `${rows.join('\n')}\n`);
if (process.argv.includes('--sounds')) {
  save('rules.jsonl', withSounds(lines('rules.jsonl'), 'core:arcane', { kin, sounds, heard }));
  await server.close();
  process.exit(0);
}
save('rules.jsonl', [
  ...lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:arcane"')),
  JSON.stringify({ key: 'core:arcane', value: { kin, sounds, heard, towers } }),
]);
const pattern = JSON.parse(lines('buildings.jsonl').find((l) => l.includes('"key":"core:lordAltar"')));
const HELP = {
  T01: '让周围的奥术塔互相接力',
  T02: '喷出火河横扫敌群',
  T03: '闪电连跳，再引天雷',
  T04: '冰陨砸进敌群，减速并留下霜印',
  T05: '光束犁开地面，整条沟一起炸开',
  T06: '护住周围的友军和建筑，限两座',
  T07: '群星坠落，限建一座',
};
const spires = Object.entries(SPIRE_TABLE).map(([key, s], i) => {
  const { name, hp, armor, gold, wood, note, sight, spire } = s;
  const model = `spire-${spire.id}`;
  return JSON.stringify({
    ...{
      ...pattern,
      name,
      hp,
      armor,
      damage: s.dmg || 0,
      attack: 'core:magic',
      rate: s.rate ?? 1,
      range: s.range ?? 0,
    },
    ...{
      splash: s.splash ?? 0,
      gold,
      wood,
      seconds: s.bt,
      key: `core:${key}`,
      model,
      art: model,
      zone: s.terr,
      train: [],
    },
    ...{ sight, light: false, flammable: 0, note, width: s.w, depth: s.w, height: s.h, menu: 19 + i },
    ...{ help: HELP[spire.id], icon: ['spires', 4, 2, i], cap: spire.cap ?? 0 },
  });
});
const kept = lines('buildings.jsonl').filter(
  (l) => !Object.keys(SPIRE_TABLE).some((k) => l.includes(`"key":"core:${k}"`)),
);
save('buildings.jsonl', [...kept, ...spires]);
// Her later bodies are units nobody can place: she becomes them.
const forms = ['S03A', 'S07'];
const rows = lines('units.jsonl').filter((l) => !forms.some((f) => l.startsWith(`{"key":"core:visitor-arc-${f}"`)));
const first = JSON.parse(rows.find((l) => l.startsWith('{"key":"core:visitor-arc-F1"')));
for (const f of forms) {
  const u = wild.ARCANE_STATS[`arc-${f}`];
  const own = `visitor-arc-${f}`;
  rows.push(
    JSON.stringify({
      ...first,
      ...{ key: `core:${own}`, art: own, role: own, id: `arc-${f}`, name: u.name, gear: [] },
      ...{ hp: u.hp, armor: u.armor, body: u.body, damage: u.dmg, bdmg: u.dmg, speed: u.spd, range: u.range },
      rate: u.rate,
      stride: round(court.mageClip(f, 'Walk').stride ?? 6),
      height: round((first.height * u.sc) / court.KIN.F1.tall),
    }),
  );
}
const soldiers = forms.map((f) => ({ key: HIRED[f], role: HIRED[f].slice(10), body: `core:visitor-arc-${f}` }));
save('units.jsonl', ascended(rows, 'core:hire-arcane-lord', soldiers));
console.log(kin.map((m) => `${m.unit} ${m.clips.at(-1).base + m.clips.at(-1).frames}`).join('\n'), sounds.join(' '));
await server.close();
process.exit(0);
