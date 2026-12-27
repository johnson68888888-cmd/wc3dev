// Short-range separation before applying the terrain slide.
import { hypot } from '@wc3dev/core';
import { MOUNTAIN_LORD } from '../data/caldera.ts';
import { foeRow } from '../data/foes.ts';
import { BODY, bodyOf } from '../data/girth.ts';
import { HEFTS, heftOf, YIELD } from '../data/heft.ts';
import { SOLDIER } from '../data/units.ts';
import { ZOMBIE, ZRANK, ZT } from '../data/zombies.ts';
import { ringOf } from '../heroes/shield-ring.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SLIDE, slideBody } from '../world/grid.ts';
import { sizeOf } from '../zombies/stand.ts';
import { volleyMoved } from '../zombies/volley.ts';
import { crowd, MAX_RAD, Z, ZSTATE, zBoss, zGather, zHitD2, zHits } from '../zombies/zombies.ts';
import { contacts, spacingRadius } from './army-contacts.ts';
import { SQ, solMoved, solNear, solNearSlots } from './soldier-grid.ts';
import { slide } from './soldier-slide.ts';
import { SOL, type Soldier } from './units.ts';

const { dying: DYING } = ZSTATE;
/** A directed hero can shoulder past lesser enemies. Keep the marked victim and bosses solid. */
function focusedMelee(s: Soldier): boolean {
  return (
    !!s.def.hero &&
    !!s.def.melee &&
    (s.mode === ANIM.move || s.mode === ANIM.attack) &&
    s.order.kind === 'target' &&
    s.order.target > 0
  );
}

/** Shares the room with overlapping living zombies by weight (an inline loop over gathered hits: a visitor's d2
 *  argument is boxed). */
function zombiePush(s: Soldier, dt: number): void {
  const radius = bodyOf(s.def);
  const focus = focusedMelee(s);
  const own = heftOf(s.def) * HEFTS;
  const n = zGather(s.x, s.z, radius + MAX_RAD);
  const hits = zHits();
  const hd2 = zHitD2();
  for (let k = 0; k < n; k++) {
    const j = hits[k];
    if (Z.state[j] === DYING) continue;
    const rr = radius + BODY[sizeOf(j)];
    const d2 = hd2[k];
    if (d2 >= rr * rr || d2 <= 1e-6) continue;
    const d = Math.sqrt(d2);
    const share = YIELD[own + foeRow(Z.type[j], Z.rank[j], Z.host[j]).heft];
    let p = ((rr - d) / d) * share;
    if (focus && Z.id[j] !== s.order.target && !zBoss(j) && Z.rank[j] !== ZRANK.leader) {
      makeRoom(s, j, rr - d, dt);
      // a bystander must not reset every windup
      p *= s.mode === ANIM.attack ? 0 : SOLDIER.chase.focusPush;
    } else if (share < 1) {
      // it backs straight off, no faster than a crowd parts
      const k = Math.min((rr - d) * (1 - share), dt * ZOMBIE.pushSpeed) / d;
      SLIDE[2] = (Z.x[j] - s.x) * k;
      SLIDE[3] = (Z.z[j] - s.z) * k;
      slideZombie(j);
    }
    push[0] += (s.x - Z.x[j]) * p;
    push[1] += (s.z - Z.z[j]) * p;
  }
}

/** Split the pack sideways at its usual separation speed. Never push a blocker through terrain. */
function makeRoom(s: Soldier, j: number, depth: number, dt: number): void {
  const nx = Math.cos(s.yaw);
  const nz = -Math.sin(s.yaw);
  const side = (Z.x[j] - s.x) * nx + (Z.z[j] - s.z) * nz;
  const shift = (side < 0 ? -1 : 1) * Math.min(depth, dt * ZOMBIE.pushSpeed);
  SLIDE[2] = nx * shift;
  SLIDE[3] = nz * shift;
  slideZombie(j);
}

/** Moves zombie j by the way written to SLIDE; terrain stops it. */
function slideZombie(j: number): void {
  SLIDE[0] = Z.x[j];
  SLIDE[1] = Z.z[j];
  SLIDE[4] = ZT[Z.type[j]].rad;
  slideBody();
  Z.x[j] = SLIDE[0];
  Z.z[j] = SLIDE[1];
  volleyMoved(j, crowd, Z);
}

// Large recruits can share an exit or rally point. Guards may still be alive after their lord dies.
function largestNeighbor(s: Soldier): number {
  if (s.def.guest) return 1.3;
  if ((G.furnace && !G.camps[G.furnace.camp]?.left) || (G.stag && !G.camps[G.stag.camp]?.left))
    return MOUNTAIN_LORD.sc * 0.32;
  return SOLDIER.spacing * 0.5;
}
// push accumulator (module scratch: no allocation per soldier)
const push = new Float64Array(2);
function troopPush(s: Soldier): void {
  const group = heftOf(s.def);
  const radius = spacingRadius(s);
  const range = radius + largestNeighbor(s);
  if (contacts) {
    const p = contacts.push(s.slot, s.x, s.z, radius, group, range, 1e-6);
    push[0] = p[0];
    push[1] = p[1];
    return;
  }
  push[0] = 0;
  push[1] = 0;
  const own = group * HEFTS;
  SQ[2] = range;
  const m = solNear(s.slot);
  const near = solNearSlots();
  for (let q = 0; q < m; q++) {
    const o = SOL[near[q]];
    const dx = s.x - o.x;
    const dz = s.z - o.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const gap = radius + spacingRadius(o);
    if (d >= gap) continue;
    const p = ((gap - d) / d) * YIELD[own + heftOf(o.def)];
    push[0] += dx * p;
    push[1] += dz * p;
  }
}
/** Separation from other soldiers, room shared with zombies by weight (no walking through crowds), then move. */
export function pushApart(s: Soldier, dt: number): void {
  troopPush(s);
  zombiePush(s, dt);
  if (ringOf(s)) push[0] = push[1] = 0; // rooted behind his shields
  const pl = hypot(push[0], push[1]);
  const pm = SOLDIER.pushSpeed * dt + SOLDIER.pushMin;
  const k = pl > pm ? pm / pl : 1;
  const thrown = s.shove > 0 ? dt : 0;
  SLIDE[2] = s.vx * dt + push[0] * k + s.shoveX * thrown;
  SLIDE[3] = s.vz * dt + push[1] * k + s.shoveZ * thrown;
  slide(s);
  solMoved(s.slot);
}
