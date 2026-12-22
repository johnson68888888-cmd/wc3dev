// Run a repeatable default-rules campaign matrix, one simulation per worker at a time.

import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, Worker, workerData } from 'node:worker_threads';
import { HORDE_F as H, horde } from '../src/ai/horde-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { inspectable } from '../src/buildings/scout.ts';
import { PLAYTEST } from '../src/data/autoplay.ts';
import { DIFFICULTIES, HELL } from '../src/data/game.ts';
import { HOST } from '../src/data/legion.ts';
import type { MapSpec } from '../src/data/map.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import { MAP_PRESETS } from '../src/data/map-presets.ts';
import { DEFAULT_RULES } from '../src/data/rules.ts';
import { playGame } from '../src/dev/playtest.ts';
import { command } from '../src/sim/commands.ts';
import { E, EV } from '../src/sim/events.ts';
import { HUMAN } from '../src/sim/faction.ts';
import { newGame } from '../src/sim/game.ts';
import { G, wallet } from '../src/sim/game-state.ts';
import { SIM_HZ, simStep } from '../src/sim/sim.ts';
import { depots, stockLimit } from '../src/sim/storage.ts';
import { SOL } from '../src/units/units.ts';
import { findRecommendedBase } from '../src/world/found-base.ts';
import { CAMP } from '../src/world/grid.ts';
import { Z, zRowOf } from '../src/zombies/zombies.ts';
import { observeDefense } from './observe-defense.ts';
import { productionSample } from './observe-economy.ts';

interface Case {
  map: string;
  seed: number;
  diff: number;
}
interface Troop {
  id: number;
  role: string;
  born: number;
  start: number;
  wave: number;
  leave?: number;
  near?: number;
  contact?: number;
  lost?: number;
  escort?: number;
  together?: number;
}
const now = () => Math.round(G.time * 20) / 20;
function record(troops: Troop[], starts: Map<number, number>) {
  for (let k = 0; k < EV.n; k++) {
    if (EV.kind[k] === E.jobStart) starts.set(EV.v[k], now());
    if (EV.kind[k] !== E.unitExit) continue;
    const id = EV.y[k];
    const i = zRowOf(id, -1);
    const role = HOST[Z.host[i] - 1];
    if (role) troops.push({ id, role: role.id, start: starts.get(EV.v[k]) ?? -1, born: now(), wave: G.wave });
  }
}
function positions(troops: Troop[]) {
  const h = horde();
  for (const t of troops) {
    if (t.lost) continue;
    const i = zRowOf(t.id, -1);
    if (i < 0) {
      t.lost = now();
      continue;
    }
    if (!h?.sq[Z.sq[i] - 1]?.hold) t.leave ??= now();
    if (Math.hypot(Z.x[i] - G.campX, Z.z[i] - G.campZ) < 32) t.near ??= now();
    if (G.cohorts[t.id]?.move >= 0 || Z.hp[i] < Z.mhp[i]) t.contact ??= now();
    if (t.leave === now() && t.role.startsWith('F')) {
      t.together = troops.filter((u) => {
        const j = zRowOf(u.id, -1);
        return j >= 0 && u !== t && Z.sq[i] && Z.sq[i] === Z.sq[j];
      }).length;
      t.escort = troops.filter((u) => {
        const j = zRowOf(u.id, -1);
        return j >= 0 && u !== t && !u.role.startsWith('F') && Math.hypot(Z.x[i] - Z.x[j], Z.z[i] - Z.z[j]) <= 18;
      }).length;
    }
  }
}
// Supplement the preset matrix with seeded large plains and reproducible player-selected starts.
function battlefield(c: Case): MapSpec | undefined {
  if (c.map === 'thicket') return { ...DEFAULT_MAP, size: 'vast', trees: 'lush', spawn: 'center', seed: c.seed };
  if (c.map === 'wildwood') return { ...DEFAULT_MAP, size: 'vast', spawn: 'center', seed: c.seed };
  if (c.map === 'classic') return DEFAULT_MAP;
  if (c.map === 'prairie' || c.map === 'edge')
    return { ...DEFAULT_MAP, size: 'large', spawn: c.map === 'edge' ? 'pick' : 'center', seed: c.seed };
  return MAP_PRESETS.find((p) => p.id === c.map)?.map;
}
function startAt(c: Case) {
  if (c.map !== 'edge') return findRecommendedBase();
  const p = process.env.BASE?.split(',').map(Number);
  if (p?.length !== 2 || !p.every(Number.isFinite)) throw Error('Set BASE=x,z for the edge scenario');
  return p;
}
function duration() {
  const limit = Number(process.env.LIMIT ?? (G.rules.endless ? 7200 : PLAYTEST.maxTime));
  if (!Number.isFinite(limit) || limit <= 0) throw Error('Expected a positive LIMIT in seconds');
  return limit;
}
function campaign(c: Case, map: MapSpec, observe: () => void) {
  const rules = process.env.ENDLESS && c.diff === HELL.v ? { ...DEFAULT_RULES, endless: true as const } : DEFAULT_RULES;
  if (!process.env.DEPUTY) return playGame(c.seed, c.diff, 'watcher', map, observe, rules);
  newGame(c.diff, c.seed, map, rules);
  if (!G.founded) {
    const [x, z] = startAt(c);
    if (command({ t: 'foundBase', x, z })) throw Error('founding failed');
  }
  if (command({ t: 'deputy', level: 4, on: true })) throw Error('deputy failed');
  const limit = duration();
  while (!G.over && G.time < limit) {
    simStep(1 / SIM_HZ);
    observe();
    EV.clear();
  }
  return { end: G.won ? 'won' : G.over ? 'lost' : 'timeout', time: Math.round(G.time), wave: G.wave };
}
function palisade() {
  if (!process.env.WALL || G.time < 100 || G.time > 280 || G.step % (SIM_HZ * 5)) return;
  const num = BLD.filter((b) => b.def.key === 'wall' && b.alive).length;
  if (num >= 24 || wallet(HUMAN).wood < 12) return;
  for (const k of [-1, 1])
    for (let n = -8; n <= 8; n++) {
      if (Math.abs(n) < 2) continue;
      if (!command({ t: 'build', key: 'wall', x: G.campX + n, z: G.campZ + k * 12 })) return;
    }
}
// Compare a fixed front with a small daylight detachment. Neither reads hidden positions.
function patrol(log: { s: number; key: string; id: number }[]) {
  if (G.time < 240 || G.night || G.nextWave - G.time < 35 || G.step % (SIM_HZ * 4)) return;
  const troops = SOL.filter((u) => u.alive && u.f === HUMAN && !u.dying && u.enter < 0);
  const ids = troops
    .filter((u) => u.def.key === 'ranger')
    .slice(0, Math.min(4, Math.floor(troops.length / 3)))
    .map((u) => u.id);
  if (!ids.length) return;
  const b = BLD.filter((b) => b.alive && b.f === H && inspectable(b) && /^[FRT]/.test(b.def.key)).sort((a, b) =>
    a.def.key.localeCompare(b.def.key),
  )[0];
  if (b) {
    if (!command({ t: 'attackBuilding', ids, id: b.id }) && log.at(-1)?.id !== b.id)
      log.push({ s: now(), key: b.def.key, id: b.id });
    return;
  }
  const bearing = Number(process.env.PATROL) + ((G.wave % 3) - 1) * 0.19;
  const point = { x: G.campX + Math.sin(bearing) * 91, z: G.campZ - Math.cos(bearing) * 91 };
  if (command({ t: 'order', ids, kind: 'move', ...point })) return;
  command({ t: 'order', ids, kind: 'move', queued: true, x: G.campX, z: G.campZ });
}
function sortie(log: { s: number; key: string; id: number }[]) {
  if (process.env.PATROL) return patrol(log);
  if (!process.env.SORTIE || G.step % (SIM_HZ * 3) || G.time < 280 || G.time > 570) return;
  const ids = SOL.filter((u) => u.alive && u.f === HUMAN && !u.dying).map((u) => u.id);
  if (!ids.length) return;
  const target = BLD.filter((b) => b.alive && b.f === H && inspectable(b) && /^[FRT]/.test(b.def.key)).sort((a, b) =>
    a.def.key.localeCompare(b.def.key),
  )[0];
  if (target) {
    if (command({ t: 'attackBuilding', ids, id: target.id }) === '' && log.at(-1)?.id !== target.id)
      log.push({ s: now(), key: target.def.key, id: target.id });
    return;
  }
  const direction = Number(process.env.SORTIE);
  command({
    t: 'order',
    ids,
    kind: 'move',
    x: G.campX + Math.sin(direction) * 80,
    z: G.campZ - Math.cos(direction) * 80,
  });
}
function survey(built: Record<string, number>, visible: Record<string, number>) {
  for (const b of BLD) {
    if (b.f !== H) continue;
    if (b.done) built[b.def.key] ??= now();
    if (b.alive && inspectable(b)) visible[b.def.key] ??= now();
  }
}
const defenses = () =>
  BLD.filter((b) => b.done && (b.def.wall || b.st.range || b.def.key.startsWith('D'))).map((b) => [
    b.f,
    b.def.key,
    b.x,
    b.z,
    b.alive,
  ]);
function snapshot(r: NonNullable<ReturnType<typeof horde>>['industry']) {
  const w = wallet(H);
  return {
    s: now(),
    ...productionSample(),
    money: [w.essence, w.bone, w.soul],
    outposts: BLD.filter((b) => b.alive && b.done && b.f === HUMAN && b.def.key === 'warehouse').map((b) => {
      const guns = BLD.filter(
        (p) => p.alive && p.done && p.f === HUMAN && p.def.range && Math.hypot(p.x - b.x, p.z - b.z) <= b.def.terr,
      );
      return [Math.round(Math.hypot(b.x - CAMP.x, b.z - CAMP.z)), guns.length];
    }),
    town: [wallet(HUMAN).gold, wallet(HUMAN).wood],
    limits: [
      stockLimit(HUMAN, 'gold'),
      stockLimit(HUMAN, 'wood'),
      stockLimit(H, 'essence'),
      stockLimit(H, 'bone'),
      stockLimit(H, 'soul'),
    ],
    depots: [depots(HUMAN), depots(H)],
    route: r.route,
    goal: r.selected,
    score: [...r.scores],
    jobs: r.jobs.map((o) => o.product),
    seen: r.reports.length,
    ritual: G.siege.trial?.active ? { ...G.siege.trial.active } : undefined,
  };
}
function run(c: Case) {
  const map = battlefield(c);
  if (!map) throw Error(c.map);
  const troops: Troop[] = [];
  const starts = new Map<number, number>();
  const built: Record<string, number> = {};
  const orders: Record<string, number> = {};
  const samples: unknown[] = [];
  const tech: Record<string, number> = {};
  const visible: Record<string, number> = {};
  const log: { s: number; key: string; id: number }[] = [];
  const sightings: { s: number; key: string; stage: number; pct: number }[] = [];
  const watch = observeDefense();
  const result = campaign(c, map, () => {
    for (let i = 0; i < EV.n; i++)
      if (EV.kind[i] === E.sighting)
        sightings.push({ s: now(), key: BLD[EV.id[i]].def.key, stage: EV.v[i], pct: EV.y[i] });
    palisade();
    sortie(log);
    record(troops, starts);
    if (G.step % SIM_HZ) return;
    const r = horde()?.industry;
    if (!r) throw Error('inactive economy');
    positions(troops);
    orders[r.order] = (orders[r.order] ?? 0) + 1;
    survey(built, visible);
    watch.take();
    for (const k of r.tech) tech[k] ??= now();
    if (G.step % (30 * SIM_HZ)) return;
    samples.push(snapshot(r));
  });
  return {
    ...c,
    walls: BLD.filter((b) => b.def.key === 'wall' || b.def.key === 'swall').length,
    terrain: map.seed,
    ...watch.result(),
    sortie: log.map((o) => ({ ...o, destroyed: !BLD[o.id].alive })),
    visible,
    defender: process.env.DEPUTY ? 'L4' : 'watcher',
    line: horde()?.industry.line,
    defense: defenses(),
    intel: G.siege.intel,
    trial: G.siege.trial,
    endless: G.rules.endless,
    sightings,
    ...result,
    built,
    tech,
    troops,
    orders,
    samples,
  };
}
const folder = `shots/horde-series/${process.argv[2] ?? 'current'}`;
if (isMainThread) {
  mkdirSync(folder, { recursive: true });
  const cases: Case[] = [];
  for (const map of (process.env.MAPS ?? 'endless_plains,iron_canyon,ring_fortress,classic').split(','))
    for (const seed of (process.env.SEEDS ?? '3,11,29').split(',').map(Number))
      for (const { v: diff } of DIFFICULTIES)
        if (!process.env.DIFF || Number(process.env.DIFF) === diff) cases.push({ map, seed, diff });
  const count = Math.min(cases.length, Number(process.env.JOBS ?? 6));
  for (let k = 0; k < count; k++) {
    const batch = cases.filter((_, i) => i % count === k);
    const worker = new Worker(new URL(import.meta.url), { workerData: { folder, batch } });
    worker.on('exit', (code) => {
      if (code) process.exitCode = 1;
    });
  }
} else {
  for (const c of workerData.batch as Case[]) {
    const row = run(c);
    const key = [c.map, c.seed, c.diff].join('-');
    writeFileSync(`${workerData.folder}/${key}.json`, JSON.stringify(row));
    console.log(key, row.end, row.wave, row.time, row.troops.map((t) => t.role).join(' '));
    if (row.end === 'timeout' && !row.endless) process.exitCode = 1;
  }
}
