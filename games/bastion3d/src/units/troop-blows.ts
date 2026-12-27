// Bounded follow-ups. Select first, then deal damage outside the grid's shared scratch. Ties use stable ids.

import { NearRuns } from '@wc3dev/core';
import { callLion } from '../arcane/lion.ts';
import { nextId } from '../arcane/realm.ts';
import { TROOP_LIMIT } from '../data/army-rules.ts';
import { isGiant } from '../data/lords.ts';
import { ZT } from '../data/zombies.ts';
import { SRC, setSrc } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { applyWound, BLAME, shoveZombie, zDamage } from '../zombies/zombie-damage.ts';
import { crowd, MAXZ, Z, ZSTATE, zBoss, zGather, zHits, zIndex, zRowOf } from '../zombies/zombies.ts';
import { RAY } from './proj-store.ts';
import { zShotClear } from './shot-los.ts';
import { SQ, solGather, solHits } from './soldier-grid.ts';
import { activeUntil, battleOf, type TroopBlow } from './troop-state.ts';
import { recycleBlow } from './troop-trigger.ts';
import { SOL } from './units.ts';

const selected = new Int32Array(TROOP_LIMIT.targets);
const scores = new Float64Array(TROOP_LIMIT.targets);
function remember(i: number, score: number, n: number, max: number): number {
  let at = n;
  while (at > 0) {
    const prev = at - 1;
    if (scores[prev] < score || (scores[prev] === score && Z.id[selected[prev]] < Z.id[i])) break;
    if (at < max) {
      selected[at] = selected[prev];
      scores[at] = scores[prev];
    }
    at--;
  }
  if (at < max) {
    selected[at] = i;
    scores[at] = score;
  }
  return Math.min(n + 1, max);
}

function valid(i: number, p: TroopBlow): boolean {
  return Z.state[i] !== ZSTATE.dying && Z.id[i] !== p.victim && canHit(p.f, Z.f[i]);
}

const links = new NearRuns(16);
function burst(p: TroopBlow): number {
  const { list, sx, sz } = crowd;
  links.begin(crowd.o, p.x, p.z, p.radius);
  let n = 0;
  while (links.next(crowd)) {
    for (let q = links.from; q < links.end; q++) {
      const d = (sx[q] - p.x) ** 2 + (sz[q] - p.z) ** 2;
      const i = list[q];
      if (d > links.bound2 || i >= Z.n || !valid(i, p)) continue;
      n = remember(i, d, n, p.targets);
      if (n === p.targets) links.bound2 = scores[n - 1];
    }
  }
  return n;
}

function pierce(p: TroopBlow): number {
  const ux = Math.sin(p.yaw);
  const uz = Math.cos(p.yaw);
  const count = zGather(p.x, p.z, Math.hypot(p.radius, p.halfWidth));
  const hits = zHits();
  let n = 0;
  for (let k = 0; k < count; k++) {
    const i = hits[k];
    if (!valid(i, p)) continue;
    const dx = Z.x[i] - p.x;
    const dz = Z.z[i] - p.z;
    const score = dx * ux + dz * uz;
    if (score <= 0 || score > p.radius || Math.abs(dx * uz - dz * ux) > p.halfWidth) continue;
    if (n === p.targets && score > scores[n - 1]) continue;
    if (zShotClear(p.x, p.z, i)) n = remember(i, score, n, p.targets);
  }
  return n;
}

function jump(p: TroopBlow, x: number, z: number, used: number): number {
  const { list, sx, sz } = crowd;
  links.begin(crowd.o, x, z, p.radius);
  let best = -1;
  while (links.next(crowd)) {
    for (let q = links.from; q < links.end; q++) {
      const d = (sx[q] - x) ** 2 + (sz[q] - z) ** 2;
      if (d > links.bound2) continue;
      const i = list[q];
      if (i >= Z.n || !valid(i, p) || picked(i, used)) continue;
      if (d === links.bound2 && best >= 0 && Z.id[best] < Z.id[i]) continue;
      best = i;
      links.bound2 = d;
    }
  }
  return best;
}

function picked(i: number, used: number): boolean {
  for (let j = 0; j < used; j++) if (selected[j] === i) return true;
  return false;
}

/** A link always starts at the last victim. A dead original still supplies its snapshotted point. */
function chain(p: TroopBlow): void {
  let x = p.x;
  let z = p.z;
  const first = zRowOf(p.victim, -1);
  EV.emit(E.chain, x, first >= 0 ? ZT[Z.type[first]].hitY * Z.sc[first] : 1, z, 0);
  for (let j = 0; j < p.targets; j++) {
    const best = jump(p, x, z, j);
    if (best < 0) break;
    x = Z.x[best];
    z = Z.z[best];
    selected[j] = best;
    EV.emit(E.chain, x, ZT[Z.type[best]].hitY * Z.sc[best], z, j + 1);
    extraHit(best, p);
  }
}

// Resolve all hits against the positions the grid indexed. Simultaneous waves keep just the strongest shove.
// Only touched rows are visited and cleared. Corpse compaction runs outside this pass.
const pushed = new Int32Array(MAXZ);
const lengths = new Float64Array(MAXZ);
const pushX = new Float64Array(MAXZ);
const pushZ = new Float64Array(MAXZ);
let pushes = 0;

function displace(): void {
  for (let j = 0; j < pushes; j++) {
    const i = pushed[j];
    if (Z.state[i] !== ZSTATE.dying) shoveZombie(i, pushX[i], pushZ[i], lengths[i]);
    lengths[i] = 0;
  }
  pushes = 0;
}

function extraHit(i: number, p: TroopBlow): void {
  setSrc(SRC.skill);
  BLAME.f = p.f;
  zDamage(i, p.dmg, p.atk, false, false, false, true);
  if (!p.push || p.push <= lengths[i] || Z.state[i] === ZSTATE.dying || zBoss(i)) return;
  if (!lengths[i]) pushed[pushes++] = i;
  lengths[i] = p.push;
  const dx = Z.x[i] - p.x;
  const dz = Z.z[i] - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const ux = d ? dx / d : Math.sin(p.yaw);
  const uz = d ? dz / d : Math.cos(p.yaw);
  pushX[i] = ux * p.push;
  pushZ[i] = uz * p.push;
}

function inherit(p: TroopBlow): void {
  SQ[0] = p.x;
  SQ[1] = p.z;
  SQ[2] = p.radius;
  const n = solGather();
  const hits = solHits();
  let best = -1;
  let d = p.radius * p.radius;
  for (let j = 0; j < n; j++) {
    const s = SOL[hits[j]];
    if (!s.alive || s.f !== p.f || s.def.guest || s.def.hero || s.def.summon || isGiant(s.def.key)) continue;
    const score = (s.x - p.x) ** 2 + (s.z - p.z) ** 2;
    if (score > d || (score === d && best >= 0 && SOL[best].id < s.id)) continue;
    best = s.slot;
    d = score;
  }
  if (best < 0) return;
  const b = battleOf(SOL[best]);
  if (activeUntil(b.bonusEnd) && (b.bonus > p.dmg || (b.bonus === p.dmg && b.bonusEnd >= G.time + p.seconds))) return;
  b.bonus = p.dmg;
  b.bonusEnd = G.time + p.seconds;
}

function reflect(p: TroopBlow): void {
  const i = zRowOf(p.victim, -1);
  if (i < 0 || Z.state[i] === ZSTATE.dying || !canHit(p.f, Z.f[i])) return;
  setSrc(SRC.skill);
  BLAME.f = p.f;
  applyWound(i, p.dmg, false, false, true);
}

/** Draw the continuation up to the last body actually struck, using the ordinary steel shot's afterimage. */
function trace(p: TroopBlow, last: number): void {
  const i = zRowOf(p.victim, -1);
  const y = groundY(p.x, p.z) + (i < 0 ? 1 : ZT[Z.type[i]].hitY * Z.sc[i]);
  const end = groundY(Z.x[last], Z.z[last]) + ZT[Z.type[last]].hitY * Z.sc[last];
  EV.emit(E.rayStart, p.x, y, p.z, Z.id[last], RAY.steel);
  EV.emit(E.rayEnd, Z.x[last], end, Z.z[last], 0, RAY.steel);
}

function resolve(p: TroopBlow): void {
  switch (p.type) {
    case 'lion':
      callLion({ f: p.f, atk: p.atk, who: 0, key: 0 }, nextId(), p.x, p.z, p.yaw, p.radius, p.dmg);
      return;
    case 'inherit':
      inherit(p);
      return;
    case 'reflect':
      reflect(p);
      return;
    case 'chain':
      chain(p);
      return;
  }
  const n = p.type === 'burst' ? burst(p) : pierce(p);
  if (p.type === 'burst') EV.emit(E.troopBurst, p.x, 0, p.z, p.radius);
  else if (n) trace(p, selected[n - 1]);
  for (let k = 0; k < n; k++) extraHit(selected[k], p);
}

/** Stable order, including several queued hits on the same tick. Leave later impacts in the save. */
export function troopBlows(): void {
  const q = G.troopWar.queue;
  if (!q.length) return;
  const old = BLAME.f;
  let kept = 0;
  let indexed = false;
  for (let k = 0; k < q.length; k++) {
    const p = q[k];
    if (activeUntil(p.at)) q[kept++] = p;
    else {
      // Zombies have moved or swapped rows since the start of this tick. Rebuild only for a due spatial hit.
      if (!indexed && p.targets) {
        zIndex();
        indexed = true;
      }
      resolve(p);
      recycleBlow(p);
    }
  }
  if (pushes) displace();
  q.length = kept;
  BLAME.f = old;
}
