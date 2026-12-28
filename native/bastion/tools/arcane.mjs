// The arcane court as one rules row, and the master's two later forms as units: numbers, clip times and where the head
// of the weapon is at each beat, taken from the web game. Run from the repository root after changing them there:
// node native/bastion/tools/arcane.mjs
import fs from 'node:fs';
import { createServer } from 'vite';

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
const index = ([clip]) => {
  const key = clip.includes(':') ? clip : `cast:${clip}`;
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
    hire: units.find((u) => u.copy === `arc-${key}`)?.key ?? null,
    id,
    ...{ body, high, tall, rest },
    moves: moves.map((m) => ({ act: m.clip, cast: m.cast, wait: m.wait, great: !!m.great })),
    clips,
  };
});
const heard = {};
for (const kind of [...known].sort()) {
  const web = kind.startsWith('hit') ? `hit-${kind.slice(3)}` : kind;
  const note = noise.arcaneNote(web, 0);
  if (note) heard[kind] = index(note);
}
const lines = (file) =>
  fs
    .readFileSync(DIR + file, 'utf8')
    .trim()
    .split('\n');
const save = (file, rows) => fs.writeFileSync(DIR + file, `${rows.join('\n')}\n`);
save('rules.jsonl', [
  ...lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:arcane"')),
  JSON.stringify({ key: 'core:arcane', value: { kin, sounds, heard } }),
]);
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
save('units.jsonl', rows);
console.log(kin.map((m) => `${m.unit} ${m.clips.at(-1).base + m.clips.at(-1).frames}`).join('\n'), sounds.join(' '));
await server.close();
process.exit(0);
