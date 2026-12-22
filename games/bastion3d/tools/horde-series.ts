// Run a repeatable default-rules campaign matrix, one simulation per worker at a time.

import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, Worker, workerData } from 'node:worker_threads';
import { HORDE_F as H, horde } from '../src/ai/horde-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { inspectable } from '../src/buildings/scout.ts';
import { PLAYTEST } from '../src/data/autoplay.ts';
import { DIFFICULTIES } from '../src/data/game.ts';
import { HOST } from '../src/data/legion.ts';
import type { MapSpec } from '../src/data/map.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import { MAP_PRESETS } from '../src/data/map-presets.ts';
import { playGame } from '../src/dev/playtest.ts';
import { command } from '../src/sim/commands.ts';
import { E, EV } from '../src/sim/events.ts';
import { HUMAN } from '../src/sim/faction.ts';
import { newGame } from '../src/sim/game.ts';
import { G, wallet } from '../src/sim/game-state.ts';
import { SIM_HZ, simStep } from '../src/sim/sim.ts';
import { SOL } from '../src/units/units.ts';
import { findRecommendedBase } from '../src/world/found-base.ts';
import { Z, zRowOf } from '../src/zombies/zombies.ts';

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
function campaign(c: Case, map: MapSpec, observe: () => void) {
  if (!process.env.DEPUTY) return playGame(c.seed, c.diff, 'watcher', map, observe);
  newGame(c.diff, c.seed, map);
  if (!G.founded) {
    const [x, z] = findRecommendedBase();
    if (command({ t: 'foundBase', x, z })) throw Error('founding failed');
  }
  if (command({ t: 'deputy', level: 4, on: true })) throw Error('deputy failed');
  while (!G.over && G.time < PLAYTEST.maxTime) {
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
// A fixed compass sweep on the classic map. Only give a focus order after actual sight.
function sortie(log: { s: number; key: string; id: number }[]) {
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
function run(c: Case) {
  const map = c.map === 'classic' ? DEFAULT_MAP : MAP_PRESETS.find((p) => p.id === c.map)?.map;
  if (!map) throw Error(c.map);
  const troops: Troop[] = [];
  const starts = new Map<number, number>();
  const built: Record<string, number> = {};
  const orders: Record<string, number> = {};
  const samples: unknown[] = [];
  const tech: Record<string, number> = {};
  const visible: Record<string, number> = {};
  const log: { s: number; key: string; id: number }[] = [];
  const result = campaign(c, map, () => {
    palisade();
    sortie(log);
    record(troops, starts);
    if (G.step % SIM_HZ) return;
    const r = horde()?.industry;
    if (!r) throw Error('inactive economy');
    positions(troops);
    orders[r.order] = (orders[r.order] ?? 0) + 1;
    survey(built, visible);
    for (const k of r.tech) tech[k] ??= now();
    if (G.step % (30 * SIM_HZ)) return;
    const w = wallet(H);
    samples.push({
      s: now(),
      money: [w.essence, w.bone, w.soul],
      route: r.route,
      goal: r.selected,
      score: [...r.scores],
      jobs: r.jobs.map((o) => o.product),
      seen: r.reports.length,
    });
  });
  return {
    ...c,
    walls: BLD.filter((b) => b.def.key === 'wall' || b.def.key === 'swall').length,
    terrain: map.seed,
    sortie: log.map((o) => ({ ...o, destroyed: !BLD[o.id].alive })),
    visible,
    defender: process.env.DEPUTY ? 'L4' : 'watcher',
    line: horde()?.industry.line,
    end: result.end,
    time: result.time,
    wave: result.wave,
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
    if (row.end === 'timeout') process.exitCode = 1;
  }
}
