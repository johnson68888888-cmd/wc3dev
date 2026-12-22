// Persistent daylight scouting party. Only remembered coordinates guide a blind approach.
import { BLD } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { PHASE } from '../data/army.ts';
import { BASE_SIZE } from '../data/map.ts';
import { RECON as R, type Sighting } from '../data/recon.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { CAMP, HALF, N } from '../world/grid.ts';
import { explored, inSight } from '../world/vision.ts';
import type { ArmyState } from './army-state.ts';
import { travel } from './commander.ts';
import { hordeFull } from './horde-state.ts';
import { issue } from './issue.ts';
import { recalling } from './siege.ts';

type Party = ArmyState['patrol'];
const clip = (x: number) => Math.max(-HALF + R.near, Math.min(HALF - R.near, x));
export function patrolPoint(side: number, distance: number = R.distance): { x: number; z: number } {
  const angle = (side * Math.PI) / 4;
  return { x: clip(CAMP.x + Math.sin(angle) * distance), z: clip(CAMP.z - Math.cos(angle) * distance) };
}
function rank(r: Sighting) {
  if (r.key.startsWith('F')) return 10 + r.stage;
  if (G.rules.endless && r.key === 'hive') return 9;
  if (r.key === 'T03') return 8;
  if (r.key === 'R03') return 7;
  if (r.key.startsWith('T')) return 6;
  if (r.key.startsWith('R')) return 5;
  return 1;
}
function live(r: Sighting) {
  const b = BLD[r.id];
  return b?.alive && inspectable(b);
}
// Find the most recent actionable lead. An empty, visible plot retires a remembered position.
function lead(p: Party) {
  let best: Sighting | undefined;
  let score = 0;
  for (const r of G.siege.intel ?? []) {
    if (G.time - r.time > R.leadLifetime || (inSight(r.x, r.z) && !live(r))) continue;
    const value = rank(r) + (p.lead === r.id ? -1 : 0) + r.time / G.time;
    if (value > score) {
      best = r;
      score = value;
    }
  }
  return best;
}
function destination(p: Party) {
  const r = lead(p);
  if (r && (p.trips % R.scoutShare || r.key.startsWith('F'))) {
    const angle = Math.atan2(r.z - CAMP.z, r.x - CAMP.x);
    const flank = p.trips % 2 ? R.flank : -R.flank;
    const depth = rank(r) > 1 ? -R.near : R.near;
    p.x = clip(r.x + Math.cos(angle) * depth - Math.sin(angle) * flank);
    p.z = clip(r.z + Math.sin(angle) * depth + Math.cos(angle) * flank);
    p.lead = r.id;
    return;
  }
  p.lead = -1;
  for (let j = 0; j < R.sightings; j++) {
    const side = ((p.step + 0.5) * 8) / R.sweep;
    p.step = (p.step + R.searchStep) % R.sweep;
    const distance = G.wave && p.trips % 2 ? R.deep : R.radius;
    const point = patrolPoint(side, distance);
    p.x = point.x;
    p.z = point.z;
    if (!explored(p.x, p.z) && Math.hypot(p.x - CAMP.x, p.z - CAMP.z) > R.shortRange) break;
  }
}
const canScout = (s: Soldier) =>
  s.alive && !s.dying && s.ai && s.f === HUMAN && !s.def.hero && !s.def.summon && s.enter < 0;
// A large map needs one observer able to stay out past dusk. Use map bounds and real sightings only.
function explorer(p: Party, n: number) {
  if (N <= BASE_SIZE || n < R.exploreAfter || p.far.id >= 0 || p.ids.length < 2) return;
  const id = p.ids.pop();
  if (id === undefined) return;
  const f = p.far;
  f.id = id;
  f.until = G.time + R.expedition;
  const angle = Math.atan2(-CAMP.z, -CAMP.x);
  const turn = f.sector % 2 === 0 ? 1 : -1;
  const course = angle + turn * Math.ceil(f.sector / 2) * R.ringStep;
  f.sector = (f.sector + 1) % R.sightings;
  const distance = Math.min(HALF * R.deepShare + Math.hypot(CAMP.x, CAMP.z), R.expedition * R.expeditionSpeed);
  f.x = clip(CAMP.x + Math.cos(course) * distance);
  f.z = clip(CAMP.z + Math.sin(course) * distance);
}
function releaseExplorer(a: ArmyState) {
  const f = a.patrol.far;
  if (f.id < 0) return;
  const s = SOL.find((u) => u.id === f.id);
  if (!s || !canScout(s) || a.breach >= 0 || G.finalSpawned || G.time >= f.until || s.hp < s.def.hp * R.retreat)
    f.id = -1;
}
function dispatch(p: Party) {
  let n = 0;
  for (const s of SOL) if (canScout(s)) n++;
  if (n < R.reserve || (G.wave > 0 && n < R.reserve * 2)) return;
  const cap = Math.min(R.team, Math.floor(n / R.scoutShare));
  for (const s of SOL) {
    if (s.id === p.far.id || !canScout(s) || s.hp < s.def.hp * (1 - R.retreat) || s.def.key !== 'ranger') continue;
    p.ids.push(s.id);
    if (p.ids.length >= cap) break;
  }
  if (!p.ids.length) return;
  explorer(p, n);
  destination(p);
  p.trips++;
  p.until = G.time + R.timeout;
}
function recall(p: Party) {
  if (!p.ids.length) return;
  p.ids.length = 0;
  p.focus = -1;
  p.next = G.time + R.regroup;
}
function checkParty(p: Party) {
  let kept = 0;
  for (const s of SOL) if (canScout(s) && p.ids.includes(s.id) && s.hp >= s.def.hp * R.retreat) kept++;
  if (!kept) {
    recall(p);
    return;
  }
  let best = -1;
  let score = 1;
  for (const r of G.siege.intel ?? []) {
    if (rank(r) <= score || !live(r)) continue;
    if (!SOL.some((s) => canScout(s) && p.ids.includes(s.id) && Math.hypot(s.x - r.x, s.z - r.z) < R.raidRadius))
      continue;
    best = r.id;
    score = rank(r);
  }
  if (best >= 0 && p.focus !== best) p.attacks++;
  p.focus = best;
}
export function planPatrol(a: ArmyState): void {
  const p = a.patrol;
  if (!hordeFull() || G.time < R.scoutStart) return;
  releaseExplorer(a);
  if (a.phase !== PHASE.grow || G.night || a.breach >= 0 || recalling(a) || (G.time >= p.until && p.ids.length)) {
    recall(p);
    return;
  }
  if (!p.ids.length && G.time >= p.next && G.nextWave - G.time > R.scoutWindow) dispatch(p);
  if (p.ids.length) checkParty(p);
}
function move(s: Soldier, x: number, z: number) {
  if (s.order.kind === 'move' && Math.hypot(s.order.x - x, s.order.z - z) < 1 && s.path) return true;
  return !issue({ t: 'order', ids: [s.id], kind: 'move', x, z });
}
export function scoutReserve(a: ArmyState, s: Soldier): boolean {
  const p = a.patrol;
  if (p.far.id === s.id) return explore(p, s);
  if (!p.ids.includes(s.id) || s.enter >= 0 || s.hp < s.def.hp * R.retreat || a.breach >= 0) return false;
  if (G.nextWave - G.time < travel(s, s.x, s.z) + R.returnMargin) return move(s, CAMP.x, CAMP.z + R.near);
  const b = BLD[p.focus];
  if (b?.alive && inspectable(b)) {
    if (s.order.kind === 'target' && s.order.target === -2 - b.id) return true;
    return !issue({ t: 'attackBuilding', ids: [s.id], id: b.id });
  }
  const lane = p.ids.indexOf(s.id) % R.lanes;
  if (lane && p.lead < 0) {
    const angle = Math.atan2(p.x - CAMP.x, CAMP.z - p.z) + (lane === 1 ? -R.fan : R.fan);
    const radius = Math.hypot(p.x - CAMP.x, p.z - CAMP.z);
    const pt = patrolPoint((angle * 4) / Math.PI, radius);
    return move(s, pt.x, pt.z);
  }
  if (Math.hypot(s.x - p.x, s.z - p.z) < R.near) destination(p);
  return move(s, p.x, p.z);
}
function explore(p: Party, s: Soldier) {
  const f = p.far;
  if (Math.hypot(s.x - f.x, s.z - f.z) < R.near) {
    const radius = Math.max(R.near, Math.hypot(f.x, f.z));
    const angle = Math.atan2(f.z, f.x) + R.ringStep;
    f.x = clip(radius * Math.cos(angle));
    f.z = clip(radius * Math.sin(angle));
  }
  return move(s, f.x, f.z);
}
export function raidTarget(s: Soldier): number {
  let best = -1;
  let score = 7;
  for (const r of G.siege.intel ?? []) {
    if (!live(r) || travel(s, r.x, r.z) + R.returnMargin > G.nextWave - G.time) continue;
    const value = rank(r);
    if (value > score) {
      best = r.id;
      score = value;
    }
  }
  return best;
}
