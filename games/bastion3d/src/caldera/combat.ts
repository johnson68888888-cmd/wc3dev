// Fixed-step damage for the wild and contracted guardian. A cast locks its direction even if the target moves.
import {
  type AuraTarget,
  burnInAura,
  CALDERA,
  CALDERA_BLOW,
  CALDERA_DAMAGE,
  CAST_TIME,
  FLAME_AURA,
  FURNACE,
  MOUNTAIN_LORD,
  RIFT,
  strikeAt,
  VOLLEY,
} from '../data/caldera.ts';
import { ZRANK } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { dazeSoldier, shoveSoldier } from '../units/ailments.ts';
import { SQ, solGather, solHits } from '../units/soldier-grid.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { applyWound, shoveZombie, zDamage } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zBoss, zGather, zHits, zRowOf } from '../zombies/zombies.ts';
import type { FurnaceState } from './state.ts';

export function openCast(x: number, z: number, tx: number, tz: number): boolean {
  const c = G.furnace;
  if (!c || c.spell || c.wait > 0) return false;
  const d = Math.hypot(tx - x, tz - z);
  if (d > FURNACE.reach || !losFree(x, z, tx, tz)) return false;
  c.spell = VOLLEY[c.next];
  c.next = (c.next + 1) % VOLLEY.length;
  c.age = 0;
  // The fissure comes out of the right fist, offset from the belly.
  const offset = c.spell === 'Fissure' ? Math.asin(Math.min(0.63, (-RIFT.x * MOUNTAIN_LORD.sc) / Math.max(1, d))) : 0;
  c.yaw = Math.atan2(tx - x, tz - z) + offset;
  return true;
}

const victim: AuraTarget = { health: 0, maxHealth: 0, exposure: 0, enemy: true, boss: false };
const area = { x: 0, z: 0, cos: 1, sin: 0, from: 0, to: 0, dt: 0, burn: 0, impact: 0 };
function resolve(c: FurnaceState, id: number, dx: number, dz: number, boss: boolean): void {
  const d2 = dx * dx + dz * dz;
  area.impact = area.burn = 0;
  if (d2 > FURNACE.arena ** 2 || (!c.spell && (boss || d2 > FLAME_AURA.radius ** 2))) return;
  let record = c.contacts[id];
  if (!record) record = c.contacts[id] = { seen: -1, inside: false, exposure: 0, hit: false };
  record.seen = G.step;
  record.inside = !boss && d2 <= FLAME_AURA.radius ** 2;
  victim.boss = boss;
  victim.exposure = record.exposure;
  area.burn = burnInAura(victim, d2, area.dt);
  record.exposure = victim.exposure;
  if (!c.spell || record.hit) return;
  const x = (dx * area.cos - dz * area.sin) / MOUNTAIN_LORD.sc;
  const z = (dz * area.cos + dx * area.sin) / MOUNTAIN_LORD.sc;
  const when = strikeAt(c.spell, x, z);
  if (area.from < when && when <= area.to) {
    record.hit = true;
    area.impact = CALDERA_DAMAGE[c.spell];
  }
}
/** The stones stun and the great cast throws outwards; whatever else he hits only takes the damage. */
function strikeSoldier(c: FurnaceState, s: Soldier, by: number): void {
  uDamage(s, area.impact, 'magic', by);
  if (!s.alive) return;
  if (c.spell === 'Barrage') dazeSoldier(s, CALDERA_BLOW.stun);
  if (c.spell !== 'Eruption') return;
  const dx = s.x - area.x;
  const dz = s.z - area.z;
  const d = Math.hypot(dx, dz) || 1;
  shoveSoldier(s, dx / d, dz / d, CALDERA_BLOW.knock);
}
function strikeZombie(c: FurnaceState, i: number, s: Soldier): void {
  if (zDamage(i, area.impact, 'magic', false, true, true) || auraImmune(i)) return;
  if (c.spell === 'Barrage') zStatusAdd(i, 'stun', CALDERA_BLOW.stun);
  if (c.spell !== 'Eruption') return;
  const dx = Z.x[i] - s.x;
  const dz = Z.z[i] - s.z;
  const k = CALDERA_BLOW.knock / (Math.hypot(dx, dz) || 1);
  shoveZombie(i, dx * k, dz * k, CALDERA_BLOW.knock);
}
function intruders(c: FurnaceState, i: number): void {
  SQ[0] = area.x = Z.x[i];
  SQ[1] = area.z = Z.z[i];
  SQ[2] = c.spell ? FURNACE.arena : FLAME_AURA.radius;
  const n = solGather();
  const hits = solHits();
  for (let k = 0; k < n; k++) {
    const s = SOL[hits[k]];
    if (!s.alive || !canHit(Z.f[i], s.f)) continue;
    victim.health = s.hp;
    victim.maxHealth = s.def.hp;
    resolve(c, s.id, s.x - area.x, s.z - area.z, s.def.key === CALDERA);
    if (area.burn) uDamage(s, area.burn, 'magic', Z.f[i], true);
    if (area.impact) strikeSoldier(c, s, Z.f[i]);
  }
}

// The king, the Father and fixed-map bosses ignore the passive, but can be hit by active spells.
function auraImmune(i: number): boolean {
  if (zBoss(i)) return true;
  if (Z.rank[i] !== ZRANK.leader || !Z.camp[i]) return false;
  const k = G.scn.camp.indexOf(Z.camp[i] - 1);
  return k >= 0 && !!LAYER.doc?.camps[k].boss;
}
function horde(c: FurnaceState): void {
  const s = SOL[c.slot];
  area.x = s.x;
  area.z = s.z;
  const n = zGather(s.x, s.z, c.spell ? FURNACE.arena : FLAME_AURA.radius);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] === ZSTATE.dying || !canHit(s.f, Z.f[i])) continue;
    victim.health = Z.hp[i];
    victim.maxHealth = Z.mhp[i];
    resolve(c, Z.id[i], Z.x[i] - s.x, Z.z[i] - s.z, auraImmune(i));
    if (area.burn && applyWound(i, area.burn, false, true)) continue;
    if (area.impact) strikeZombie(c, i, s);
  }
}

function cool(c: FurnaceState): void {
  c.spell = null;
  c.wait = FURNACE.recover;
  c.age = 0;
  for (const key in c.contacts) c.contacts[key].hit = false;
}

function casterAlive(c: FurnaceState, wild: boolean, i: number): boolean {
  if (wild) return i >= 0 && Z.state[i] !== ZSTATE.dying;
  const s = SOL[c.slot];
  return !!s?.alive && s.id === c.ally;
}
export function furnaceStep(c: FurnaceState, dt: number): void {
  const wild = G.camps[c.camp].left > 0;
  const i = wild ? zRowOf(c.wild, -1) : -1;
  const s = SOL[c.slot];
  if (!casterAlive(c, wild, i)) {
    if (c.spell) cool(c);
    return;
  }
  if (!wild && inStasis(stasis(), s)) return;
  if (c.spell && wild && Z.stun[i] > 0) cool(c);
  c.wait = Math.max(0, c.wait - dt);
  area.dt = dt;
  area.cos = Math.cos(c.yaw);
  area.sin = Math.sin(c.yaw);
  if (c.spell) {
    const length = CAST_TIME[c.spell];
    area.from = c.age / length;
    c.age += dt;
    area.to = c.age / length;
  }
  if (wild) intruders(c, i);
  else horde(c);
  expire(c);
  if (c.spell && area.to >= 1) cool(c);
}
function expire(c: FurnaceState): void {
  for (const key in c.contacts) {
    const r = c.contacts[key];
    if (r.seen === G.step) continue;
    r.exposure = 0;
    if (!r.hit) delete c.contacts[key];
  }
}
