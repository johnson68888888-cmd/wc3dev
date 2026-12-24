// The horde's building actions (design/horde-buildings.md 5): with its essence the horde brain grows bone-spike towers
// at a pressed nest (or, against a massed army, the nest nearest the player), a spawning pool by a nest once the waves
// are on, and a new nest: first a rot lane out from a nest toward the player (the warning), then the nest itself once
// the lane reached its spot. Every build goes through the same build command as the player's, as the horde faction.

import { hypot } from '@wc3dev/core';
import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { fedNest, nearPost, watched } from '../buildings/outposts.ts';
import { buildCheck } from '../buildings/tech.ts';
import { HORDE_RAISE, RAISE_IN } from '../data/ai.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { DOMAIN_GAP } from '../data/domains.ts';
import { NESTS, RAISE } from '../data/horde-buildings.ts';
import { waveLimit } from '../data/rules.ts';
import { OUTPOST } from '../data/siege.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { canPay } from '../sim/wallet.ts';
import { foeSol } from '../units/foe-target.ts';
import { atLarge, nearDomain } from '../world/domain-ground.ts';
import { CAMP } from '../world/grid.ts';
import type { BrainAction } from './brain.ts';
import { hordeMay, planRow } from './horde-plan.ts';
import { safePerimeter } from './horde-space.ts';
import { HORDE_F, horde } from './horde-state.ts';
import { colonySurplus } from './horde-stock.ts';
import { issue } from './issue.ts';
import { addCandidate, type Candidates, setInput } from './utility.ts';

const H = HORDE_F;
/** A horde building that grows rot (a nest or the hive). */
const isNest = (b: Building): boolean => b.alive && b.f === H && (b.def.key === 'hive' || b.def.key === 'nest');
const near = (a: Building, b: Building, r: number): boolean => hypot(a.x - b.x, a.z - b.z) <= r;

/** Standing horde buildings of `key` within r m of nest n. */
function around(n: Building, key: BuildingKey, r: number): number {
  let k = 0;
  for (const b of BLD) if (b.alive && b.f === H && b.def.key === key && near(n, b, r)) k++;
  return k;
}

/** 1 when nest n was hit lately, 0.6 with a player unit near it, else 0. */
function pressed(n: Building): number {
  if (G.time - n.hitT < RAISE.threatT) return 1;
  return foeSol(n.x, n.z, RAISE.threatR, H) >= 0 ? 0.6 : 0;
}

/** The nest nearest the command center, when the army the horde remembers is massed and no wave is near. */
function braced(n: Building): number {
  const h = horde();
  if (!h || !calm() || h.army.reduce((s, v) => s + v, 0) < RAISE.brace) return 0;
  const d = (b: Building): number => hypot(b.x - CAMP.x, b.z - CAMP.z);
  return BLD.some((b) => isNest(b) && b.done && d(b) < d(n)) ? 0 : RAISE.braceNeed;
}
const guardNeed = (n: Building): number =>
  Math.max(hordeMay('spike') ? pressed(n) : 0, hordeMay('brace') ? braced(n) : 0);

const rich = (key: BuildingKey): number =>
  Math.min(1, wallet(H).essence / (2 * Math.max(1, (BDEF[key] as BuildingDef).essence ?? 0)));
/** Not with the next wave close (essence goes to its troops then), nor once the last wave came. */
const calm = (): boolean => G.wave < waveLimit(G.rules) && G.nextWave - G.time >= RAISE.calm;

/** A spot for `key` r0..r1 m out from n's edge that the horde may build on (or, `anyGround`, may build on once its
 *  rot gets there), the nearest to the command center (or, `away`, the farthest) of RAISE.tries bearings round n at
 *  RAISE.rings distances, from a random bearing; null when none fits. */
function spotBy(n: Building, key: BuildingKey, r: readonly number[], away: boolean, anyGround = false) {
  const def = BDEF[key];
  const a0 = SR.ai() * Math.PI * 2;
  let best: { x: number; z: number } | null = null;
  let bd = Number.POSITIVE_INFINITY;
  for (let k = 0; k < RAISE.tries * RAISE.rings; k++) {
    const a = a0 + ((k % RAISE.tries) / RAISE.tries) * Math.PI * 2;
    const u = Math.floor(k / RAISE.tries) / Math.max(1, RAISE.rings - 1);
    const d = (r[0] as number) + u * ((r[1] as number) - (r[0] as number)) + (n.def.w + def.w) / 2;
    const fp = footprint(def, n.x + Math.cos(a) * d, n.z + Math.sin(a) * d);
    const far =
      hypot(fp.cx - CAMP.x, fp.cz - CAMP.z) * (away ? -1 : 1) - (key === 'nest' ? resourceValue(fp.cx, fp.cz) : 0);
    if (far >= bd || (anyGround && !roomForNest(fp.cx, fp.cz)) || buildCheck(H, def, fp, anyGround, anyGround))
      continue;
    if (!safePerimeter(key, fp)) continue;
    best = { x: fp.cx, z: fp.cz };
    bd = far;
  }
  return best;
}

/** A new nest's spot keeps off the command center, camps, landmarks and the other nests. */
function roomForNest(x: number, z: number): boolean {
  if (hypot(x - CAMP.x, z - CAMP.z) < RAISE.ccGap) return false;
  if (nearDomain(x, z, DOMAIN_GAP.hive)) return false;
  if (G.camps.some((c) => atLarge(c) && hypot(c.x - x, c.z - z) < RAISE.campGap)) return false;
  if (LAYER.sites.some((s) => atLarge(s) && hypot(s.x - x, s.z - z) < RAISE.siteGap)) return false;
  return !BLD.some((b) => isNest(b) && hypot(b.x - x, b.z - z) < NESTS.spacing);
}

/** Issues the build of `key` at a spot by nest `id`; false when there is none. */
function raiseBy(id: number, key: BuildingKey, r: readonly number[], away: boolean): boolean {
  const n = BLD[id];
  const p = n && spotBy(n, key, r, away);
  return !!p && issue({ t: 'build', key, x: p.x, z: p.z, f: H }) === '';
}

/** One candidate per grown nest that passes `ok`, with inputs from `need`. */
function perNest(
  c: Candidates,
  act: number,
  key: BuildingKey,
  ok: (n: Building) => boolean,
  need = (_: Building) => 1,
) {
  if (!horde()?.full || !canPay(H, BDEF[key])) return;
  for (const n of BLD) {
    if (!isNest(n) || !n.done || !ok(n)) continue;
    const row = addCandidate(c, act, n.id);
    if (row < 0) return;
    setInput(c, row, RAISE_IN.rich, rich(key));
    setInput(c, row, RAISE_IN.need, need(n));
  }
}

function support(key: 'pit' | 'totem'): BrainAction {
  return {
    base: () => HORDE_RAISE.pool.base,
    cons: () => HORDE_RAISE.pool.cons,
    gather: (c, act) => perNest(c, act, key, (n) => wantsPost(n, key) && !nearPost(n, key)),
    run: (id) => raiseBy(id, key, RAISE.spikeR, true),
  };
}
function wantsPost(n: Building, key: 'pit' | 'totem'): boolean {
  if (key === 'totem') return watched(n, foeSol(n.x, n.z, OUTPOST.watch, H) >= 0);
  return fedNest(n);
}
const spike: BrainAction = {
  base: () => HORDE_RAISE.spike.base,
  cons: () => HORDE_RAISE.spike.cons,
  gather: (c, act) =>
    perNest(c, act, 'spike', (n) => guardNeed(n) > 0 && around(n, 'spike', n.def.terr + 3) < RAISE.spikes, guardNeed),
  run: (id) => raiseBy(id, 'spike', RAISE.spikeR, false),
};

/** The plan's phase still has room for a spawning pool. */
const poolRoom = (): boolean =>
  BLD.filter((b) => b.alive && b.f === H && b.def.key === 'pool').length < planRow().pools;

const pool: BrainAction = {
  base: () => HORDE_RAISE.pool.base,
  cons: () => HORDE_RAISE.pool.cons,
  gather(c, act) {
    if (hordeMay('pool') && poolRoom()) perNest(c, act, 'pool', (n) => around(n, 'pool', n.def.terr + 3) < RAISE.pools);
  },
  // Several pools may be candidates in one think: each build rechecks the plan's cap.
  run: (id) => poolRoom() && raiseBy(id, 'pool', RAISE.poolR, true),
};

const lane: BrainAction = {
  base: () => HORDE_RAISE.lane.base * (colonySurplus() ? 2 : 1),
  cons: () => HORDE_RAISE.lane.cons,
  gather(c, act) {
    const h = horde();
    if (!h || h.lane || !hordeMay('lane') || !calm() || BLD.filter(isNest).length >= NESTS.max) return;
    perNest(c, act, 'nest', () => true);
  },
  run(id) {
    const n = BLD[id];
    const p = n && spotBy(n, 'nest', RAISE.reach, false, true);
    return !!p && issue({ t: 'horde', op: 'lane', src: id, x: p.x, z: p.z, f: H }) === '';
  },
};

const root: BrainAction = {
  base: () => HORDE_RAISE.root.base,
  cons: () => HORDE_RAISE.root.cons,
  gather(c, act) {
    const l = horde()?.lane;
    if (l && l.len >= l.d && !buildCheck(H, BDEF.nest, footprint(BDEF.nest, l.x, l.z))) addCandidate(c, act, 0);
  },
  run() {
    const l = horde()?.lane;
    if (!l || issue({ t: 'build', key: 'nest', x: l.x, z: l.z, f: H }) !== '') return false;
    return issue({ t: 'horde', op: 'lane', src: -1, x: 0, z: 0, f: H }) === '';
  },
};

/** The horde brain's building actions (ai/horde.ts). They wait while a wave is being planned. */
export const RAISE_ACTS: readonly BrainAction[] = [spike, pool, lane, root, support('totem'), support('pit')];

// Prefer the forward shoulder of a known resource site to empty land slightly nearer the camp.
function resourceValue(x: number, z: number) {
  let value = 0;
  for (const k of horde()?.industry.mines ?? []) {
    const p = LAYER.sites[k];
    value = Math.max(value, RAISE.threatR - hypot(x - p.x, z - p.z));
  }
  return value;
}
