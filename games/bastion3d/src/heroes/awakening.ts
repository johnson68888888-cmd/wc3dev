// Weapon contacts are an attack snapshot. Only the nearest two eligible neighbours follow the wave.
import { AWAKENING, SUN_ARROW, WAVE, waveRadius } from '../data/awakening.ts';
import { UPGRADE } from '../data/forge.ts';
import { HERO_KINDS, HEROES, type HeroKind } from '../data/hero.ts';
import { PERK_VAL } from '../data/skills.ts';
import { SOLDIER, UDEF } from '../data/units.ts';
import { heroKill } from '../gear/legend.ts';
import { effective } from '../gear/upgrade.ts';
import { SRC, setSrc } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { fireProj } from '../units/projectiles.ts';
import { zShotClear } from '../units/shot-los.ts';
import type { Soldier } from '../units/units.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zGather, zHits, zId, zRowOf } from '../zombies/zombies.ts';
import { hasPerk } from './hero-perks.ts';

const M = PERK_VAL.multishot;
const silent = { ...SOLDIER.arrow, sound: false };
const nearest = new Int32Array(WAVE.targets + M.n);
const dist = new Float64Array(nearest.length);
const cone = Math.cos(WAVE.half);
export function weaponReady(): boolean {
  const g = G.hero.items[0];
  return !!g && typeof g !== 'string' && effective(g) >= UPGRADE.max;
}
function within(kind: HeroKind, x: number, z: number, yaw: number, j: number, r: number): number {
  const dx = Z.x[j] - x;
  const dz = Z.z[j] - z;
  const d2 = dx * dx + dz * dz;
  if (d2 > r * r) return -1;
  if (kind === 'blademaster' && dx * Math.sin(yaw) + dz * Math.cos(yaw) < Math.sqrt(d2) * cone) return -1;
  return d2;
}
function insert(count: number, limit: number, d: number, j: number): void {
  let a = Math.min(count, limit - 1);
  while (a > 0 && dist[a - 1] > d) {
    dist[a] = dist[a - 1];
    nearest[a] = nearest[a - 1];
    a--;
  }
  dist[a] = d;
  nearest[a] = j;
}
// Select once, before any damage callback can reuse the spatial hash scratch rows.
function pick(s: Soldier, zi: number, x: number, z: number, r: number, kind: HeroKind, limit: number): number {
  const n = zGather(x, z, r);
  const hits = zHits();
  let count = 0;
  for (let k = 0; k < n; k++) {
    const j = hits[k];
    if (j === zi || Z.state[j] === ZSTATE.dying || !canHit(s.f, Z.f[j])) continue;
    const d = within(kind, x, z, s.yaw, j, r);
    if (d < 0 || (count === limit && d >= dist[limit - 1])) continue;
    if (kind === 'watcher' && !zShotClear(s.x, s.z, j)) continue;
    insert(count, limit, d, j);
    if (count < limit) count++;
  }
  return count;
}

/** Reserve the talent's target first. The two weapon arrows cannot hit it or the primary. */
export function multiShot(s: Soldier, x: number, y: number, z: number, zi: number, dmg: number, awake: boolean): void {
  // One drawn bow, even when two more arrows split off. sunOrigin is the path snapshot sent on impact.
  if (awake) EV.emit(E.forgeWave, x, s.yaw, z, 0, HERO_KINDS.indexOf('watcher'));
  const talent = hasPerk('multishot') ? M.n : 0;
  if (!awake && !talent) return;
  const a = AWAKENING.watcher;
  const n = pick(
    s,
    zi,
    Z.x[zi],
    Z.z[zi],
    Math.max(talent ? M.r : 0, awake ? a.r : 0),
    'watcher',
    talent + (awake ? WAVE.targets : 0),
  );
  let extra = 0;
  for (let k = 0; k < n; k++) {
    const perk = k < talent && dist[k] <= M.r * M.r;
    if (!perk && (!awake || dist[k] > a.r * a.r || extra >= WAVE.targets)) break;
    if (!perk) extra++;
    split(s, x, y, z, nearest[k], dmg, perk, awake);
  }
}

function split(
  s: Soldier,
  x: number,
  y: number,
  z: number,
  j: number,
  dmg: number,
  perk: boolean,
  awake: boolean,
): void {
  const role = perk ? SUN_ARROW.talent : SUN_ARROW.twin;
  fireProj(
    x,
    y,
    z,
    j,
    dmg * (perk ? M.pct : AWAKENING.watcher.pct),
    s.def.atkType,
    silent,
    s.slot,
    false,
    s.f,
    awake ? role : 0,
  );
}
export function weaponWave(s: Soldier, zi: number, dmg: number, crit: boolean): void {
  if (!weaponReady()) return;
  const kind = G.hero.kind;
  const a = AWAKENING[kind];
  if (kind === 'watcher') return;
  const fan = kind === 'blademaster';
  const x = fan ? s.x : Z.x[zi];
  const z = fan ? s.z : Z.z[zi];
  const start = fan ? Math.min(a.r, Math.hypot(Z.x[zi] - x, Z.z[zi] - z)) : WAVE.core;
  const code = HERO_KINDS.indexOf(kind);
  EV.emit(E.forgeWave, x, s.yaw, z, start, crit ? -code : code);
  let n = pick(s, zi, x, z, a.r, kind, WAVE.targets);
  for (let i = 0; n && i < G.hero.fronts.length; i++) {
    const w = G.hero.fronts[i];
    if (w.target) continue;
    w.row = nearest[--n];
    w.target = zId(w.row);
    w.kind = kind;
    w.x = x;
    w.z = z;
    w.yaw = s.yaw;
    w.f = s.f;
    w.start = start;
    w.born = G.time;
    w.dmg = dmg * a.pct;
  }
}

export function waveStep(): void {
  const fronts = G.hero.fronts;
  for (let i = 0; i < fronts.length; i++) {
    const w = fronts[i];
    if (!w.target) continue;
    const j = zRowOf(w.target, w.row);
    const a = AWAKENING[w.kind];
    w.target = 0 as typeof w.target;
    if (j < 0 || Z.state[j] === ZSTATE.dying || !canHit(w.f, Z.f[j])) continue;
    const d = within(w.kind, w.x, w.z, w.yaw, j, a.r);
    if (d < 0) continue;
    const r = waveRadius(w.kind, w.start, G.time - w.born);
    if (d > r * r) {
      w.target = zId(j);
      w.row = j;
      continue;
    }
    setSrc(SRC.hero);
    EV.emit(E.forgeContact, Z.x[j], 0, Z.z[j], w.yaw, HERO_KINDS.indexOf(w.kind));
    if (zDamage(j, w.dmg, UDEF[HEROES[w.kind].unit].atkType, false, false, false, true)) heroKill(j);
  }
}
