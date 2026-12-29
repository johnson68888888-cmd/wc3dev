// Export moves and contacts for the neutral houses.
import { lines, RATE, round, save } from './move-rows.mjs';
import { webTables } from './web-data.mjs';

export { RATE };

const { server, web } = await webTables();
const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const plain = (v) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).map(([k, w]) => [snake(k), plain(w)]))
    : v;
const tide = await web('tide');
const units = lines('units.jsonl').map(JSON.parse);
const { COURT_SCALE } = await web('court-wild');
const noise = await web('tide-sound');
const sounds = noise.COURT_SOUNDS.map((s) => `court:${s}`);
const heard = (id, clip) => (noise.COURT_SOUND[id][clip] ?? []).map(([at, s]) => [at, sounds.indexOf(`court:${s}`)]);
const fighters = Object.entries(tide.COURT).map(([id, c]) => {
  let base = 80;
  const size = COURT_SCALE[id] ?? 1;
  const deed = (key, d, clip = d.clip) => {
    const { seconds, hits = [], tip = [] } = tide.courtClip(id, clip);
    const frames = key === 'blow' ? 20 : Math.ceil(seconds * RATE) + 1;
    const out = {
      key,
      clip,
      cd: d.cd,
      range: d.range,
      crowd: d.crowd ?? 0,
      lock: d.lock,
      seconds,
      hits,
      tip: tip.map((p) => p.map((v) => v * size)),
      base: key === 'blow' ? 20 : base,
      frames,
      sound: heard(id, clip),
    };
    if (key !== 'blow') base += frames;
    return out;
  };
  const skills = Object.entries(c.skills).map(([key, d]) => deed(key, d));
  if (id === 'C2') skills.push(deed('left', c.blow, 'AttackL'));
  return {
    unit: `core:visitor-${id}`,
    hire: units.find((u) => u.copy === id)?.key ?? null,
    keep: c.keep ?? 0,
    stride: (tide.courtClip(id, 'Walk').stride ?? 1) * (COURT_SCALE[id] ?? 1),
    blow: deed('blow', c.blow),
    skills,
  };
});
const path = [];
for (let w = 0; w <= tide.WHALE.seconds + 0.001; w += 0.05) {
  const at = { along: 0, up: 0, pitch: 0 };
  tide.whaleAt(w, at);
  path.push([at.along, at.up, at.pitch].map(round));
}
const value = { ...plain(tide.TIDE), whale: { ...plain(tide.WHALE), path }, fighters, sounds };
const rows = lines('rules.jsonl').filter((l) => !l.startsWith('{"key":"core:tide"'));
rows.push(JSON.stringify({ key: 'core:tide', value }));
save('rules.jsonl', rows);
console.log(JSON.stringify(value).slice(0, 900));
await server.close();
process.exit(0);
