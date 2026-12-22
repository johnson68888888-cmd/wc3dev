// Persistent daylight scouting party. Only remembered coordinates guide a blind approach.

import { BLD } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { ARMY as A, PHASE } from '../data/army.ts';
import { BASE_SIZE, MAP_SIZES } from '../data/map.ts';
import { RECON as R, type Sighting } from '../data/recon.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { CAMP, HALF, N } from '../world/grid.ts';
import { explored, inSight } from '../world/vision.ts';
import type { ArmyState } from './army-state.ts';
import { travel } from './commander.ts';
import { HORDE_F, hordeFull } from './horde-state.ts';
import { issue } from './issue.ts';
import { routeMarker, securePost } from './landmarks.ts';
import { skirt } from './scout-route.ts';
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
  if (N <= BASE_SIZE || n < R.exploreAfter || p.far.id >= 0 || !p.ids.length) return;
  const f = p.far;
  f.id = p.ids.pop() ?? -1;
  f.focus = -1;
  f.wing.length = 0;
  while (p.ids.length && f.wing.length + 1 < R.deepLimit) f.wing.push(p.ids.pop() ?? -1);
  f.until = G.time + R.expedition;
  const reach = Math.min(HALF * R.deepShare, R.expedition * R.expeditionSpeed - Math.hypot(CAMP.x, CAMP.z));
  // Sweep along a flank before trying the central diagonal. Routes depend only on our own spawn.
  const index = N >= MAP_SIZES.huge ? (f.sector + 2) % R.turns.length : f.sector;
  const [u, v] = R.turns[index];
  f.sector = (f.sector + 1) % R.turns.length;
  f.x = clip(-Math.sign(CAMP.x || 1) * reach * u);
  f.z = clip(-Math.sign(CAMP.z || 1) * reach * v);
  if (N >= MAP_SIZES.huge && G.wave && f.sector % 2) flankSweep(f);
  redirect(p);
}
function redirect(p: Party) {
  const f = p.far;
  const seen = lead(p);
  if (seen && (f.sector % R.scoutShare || rank(seen) > 1)) {
    f.x = seen.x;
    f.z = seen.z;
  } else {
    const sweep = N >= MAP_SIZES.huge && G.wave > 0 && f.sector % R.scoutShare !== 2;
    const post = sweep || f.sector % R.scoutShare === 0 ? undefined : routeMarker(f.x, f.z, f.sector);
    if (post) {
      f.x = post.x;
      f.z = post.z;
    }
  }
}
export function abroad(a: ArmyState, id: number): boolean {
  const f = a.patrol.far;
  return f.id === id || f.wing.includes(id);
}
function releaseExplorer(a: ArmyState) {
  const f = a.patrol.far;
  if (f.id < 0) return;
  const keep = (id: number) => SOL.some((s) => s.id === id && canScout(s) && s.hp >= s.def.hp * R.retreat);
  f.wing = f.wing.filter(keep);
  if (!keep(f.id)) f.id = f.wing.pop() ?? -1;
  if (a.breach >= 0 || G.finalSpawned || G.time >= f.until) {
    f.id = -1;
    f.wing.length = 0;
  }
  updateFocus(a);
}
function updateFocus(a: ArmyState) {
  const f = a.patrol.far;
  const previous = f.focus;
  f.focus = -1;
  if (f.id < 0) return;
  let score = 1;
  for (const r of G.siege.intel ?? []) {
    if (rank(r) <= score || !live(r)) continue;
    if (!SOL.some((s) => abroad(a, s.id) && Math.hypot(s.x - r.x, s.z - r.z) < R.raidRadius)) continue;
    f.focus = r.id;
    score = rank(r);
  }
  if (f.focus < 0) f.focus = opportunity(f.wing, f.id);
  if (f.focus >= 0 && previous !== f.focus) a.patrol.attacks++;
}
// Production sites outside the strategic alerts can still be raided during a visible approach.
function opportunity(ids: number[], leader = -1) {
  const party = SOL.filter((s) => canScout(s) && (s.id === leader || ids.includes(s.id)));
  let best = R.raidRadius as number;
  let id = -1;
  for (const b of BLD) {
    if (!inspectable(b) || !b.alive || b.f !== HORDE_F || !/^(?:[BESRTF]0|pool|pit|totem|nest|hive)/.test(b.def.key))
      continue;
    for (const s of party) {
      const d = Math.hypot(s.x - b.x, s.z - b.z);
      if (d < best) {
        best = d;
        id = b.id;
      }
    }
  }
  return id;
}
function available(p: Party, s: Soldier) {
  return (
    !(p.returning.includes(s.id) || p.hunt.ids.includes(s.id) || s.id === p.far.id || p.far.wing.includes(s.id)) &&
    canScout(s) &&
    s.hp >= s.def.hp * A.returnHealth &&
    (s.def.key === 'ranger' || (N >= MAP_SIZES.huge && s.def.key === 'net-hunter'))
  );
}
function musterCount() {
  let n = 0;
  for (const s of SOL) if (canScout(s)) n++;
  return n;
}
function dispatch(p: Party) {
  const n = musterCount();
  if (n < R.reserve || (G.wave > 0 && n < R.reserve * 2 && (N <= BASE_SIZE || p.far.id >= 0))) return;
  const away = p.far.id < 0 ? 0 : p.far.wing.length + 1;
  const cap =
    Math.min(R.team, Math.floor(n / R.scoutShare), n - p.hunt.ids.length - p.returning.length - R.reserve + 1) - away;
  if (cap < 1) return;
  for (const s of SOL) {
    if (!available(p, s)) continue;
    p.ids.push(s.id);
    if (p.ids.length >= cap) break;
  }
  if (!p.ids.length) return;
  explorer(p, n);
  if (p.ids.length) destination(p);
  else p.next = G.time + R.regroup;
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
  const liveIds = p.ids.filter((id) => SOL.some((s) => s.id === id && canScout(s) && s.hp >= s.def.hp * R.retreat));
  if (!liveIds.length) {
    recall(p);
    return;
  }
  p.ids = liveIds;
  let best = -1;
  let score = 1;
  for (const r of G.siege.intel ?? []) {
    if (rank(r) <= score || !live(r)) continue;
    if (!SOL.some((s) => canScout(s) && p.ids.includes(s.id) && Math.hypot(s.x - r.x, s.z - r.z) < R.raidRadius))
      continue;
    best = r.id;
    score = rank(r);
  }
  if (best < 0 && N > BASE_SIZE) best = opportunity(p.ids);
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
  if (abroad(a, s.id)) return explore(p, s);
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
  const b = BLD[f.focus];
  if (b && inspectable(b) && b.alive) {
    if (s.order.kind === 'target' && s.order.target === -2 - b.id) return true;
    return !issue({ t: 'attackBuilding', ids: [s.id], id: b.id });
  }
  if (s.id === f.id && securePost(s)) return true;
  if (s.id === f.id && Math.hypot(s.x - f.x, s.z - f.z) < R.near) {
    const radius = Math.max(R.near, Math.hypot(f.x, f.z));
    const angle = Math.atan2(f.z, f.x) + R.ringStep / 2;
    f.x = clip(radius * Math.cos(angle));
    f.z = clip(radius * Math.sin(angle));
  }
  const bearing = Math.atan2(f.z - CAMP.z, f.x - CAMP.x);
  const shift = N >= MAP_SIZES.huge && s.id !== f.id ? (f.wing.indexOf(s.id) === 0 ? -1 : 1) * R.sweepWidth : 0;
  const x = clip(f.x - Math.sin(bearing) * shift);
  const z = clip(f.z + Math.cos(bearing) * shift);
  const diversion = skirt(s, x, z);
  return diversion ? move(s, diversion.x, diversion.z) : move(s, x, z);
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

// Alternate long crossings with nearer sweeps on our own side of a large battlefield.
function flankSweep(f: Party['far']) {
  const turn = f.sector * R.searchStep;
  for (let j = 0; j < R.sightings; j++) {
    const pt = patrolPoint((turn + j) % 8, R.deep);
    if (explored(pt.x, pt.z) || Math.hypot(pt.x - CAMP.x, pt.z - CAMP.z) < R.shortRange) continue;
    f.x = pt.x;
    f.z = pt.z;
    return;
  }
}
