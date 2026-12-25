// Landmarks of a map (data/map-layer.ts MAP_SITE): capture and loss, mine / lumber income, tower bolts,
// shrine and sanctum healing, trap rockfalls, treasure caches. No three / DOM.

import { ARCANE_BOON } from '../data/arcane-wild.ts';
import { frontierSite, RECRUITS } from '../data/frontier.ts';
import { hallCamp, isHallSite } from '../data/hall-posts.ts';
import { MAP_SITE, type MapLayer, type SiteKind, ZONE } from '../data/map-layer.ts';
import { grantJewel } from '../gear/jewels.ts';
import { lootRoll } from '../gear/loot.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { deposit } from '../sim/storage.ts';
import { mend } from '../units/ailments.ts';
import { SOL } from '../units/units.ts';
import { flowGridEdited } from '../world/flow.ts';
import { cellIdx, FLOW, LAYOUT } from '../world/grid.ts';
import { zDamage, zDamageArea } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits } from '../zombies/zombies.ts';
import { domainStep } from './domain-won.ts';
import { gZone, LAYER, layerIdx, siteBody, siteReach, siteSolid } from './layer-gen.ts';

/** Our living soldiers within r of (x, z). */
function soldiersNear(x: number, z: number, r: number): number {
  let n = 0;
  const r2 = r * r;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (s.alive && (s.x - x) ** 2 + (s.z - z) ** 2 <= r2) n++;
  }
  return n;
}

/** Zombies within r of (x, z), sleeping ones too (`awake`: only active ones). */
function zombiesNear(x: number, z: number, r: number, awake = false): number {
  const n = zGather(x, z, r);
  const hits = zHits();
  let k = 0;
  for (let h = 0; h < n; h++) {
    const st = Z.state[hits[h]];
    if (st === ZSTATE.active || (!awake && st === ZSTATE.dormant)) k++;
  }
  return k;
}

const siteDoc = (k: number): MapLayer['sites'][number] => (LAYER.doc as MapLayer).sites[k];
const kindOf = (k: number): SiteKind => siteDoc(k).kind;

/** Landmark k changes hands (G.scn.own); mines and lumber camps refresh the income. */
function setOwn(k: number, own: number): void {
  G.scn.own[k] = own;
  const site = LAYER.doc?.sites[k];
  const type = site && frontierSite(site);
  if (own && type && RECRUITS[type]) G.scn.mercenaries = true;
  G.scn.prog[k] = own;
  const p = LAYER.sites[k];
  EV.emit(own ? E.siteTaken : E.siteLost, p.x, 0, p.z, 0, k);
  const kind = kindOf(k);
  if (kind === 'mine' || kind === 'lumber') G.dirtyEco = true;
}

/** Capture check of landmark k over `dt` s: ours alone there take it, zombies alone there take it back. */
function capture(k: number, dt: number): void {
  const p = LAYER.sites[k];
  const r = siteReach(siteDoc(k));
  const us = soldiersNear(p.x, p.z, r);
  const them = zombiesNear(p.x, p.z, r);
  const sc = G.scn;
  if (us && !them && (sc.own[k] || unguarded(k))) {
    sc.prog[k] = Math.min(1, sc.prog[k] + dt / MAP_SITE.takeT);
    if (!sc.own[k] && sc.prog[k] >= 1) setOwn(k, 1);
  } else if (them && !us && sc.own[k]) {
    sc.prog[k] -= dt / MAP_SITE.loseT;
    if (sc.prog[k] <= 0) setOwn(k, 0);
  } else if (!us && !sc.own[k]) sc.prog[k] = Math.max(0, sc.prog[k] - dt / MAP_SITE.loseT);
}

/** The guards of a hall, or the camp a cache names, have fallen (or were dropped, or there are none). */
export function unguarded(k: number): boolean {
  const doc = LAYER.doc;
  const site = doc?.sites[k];
  const g = site && isHallSite(site.appearance) ? hallCamp(site.appearance) : site?.guard;
  if (!doc || !g) return true;
  const row = G.scn.camp[layerIdx(doc.camps, g)] ?? -1;
  return row < 0 || (G.camps[row]?.left ?? 0) <= 0;
}

/** Cache k opens for the first soldier to reach it once its guards are gone: gold and loot. */
function openCache(k: number): void {
  const p = LAYER.sites[k];
  const d = siteDoc(k);
  if (!unguarded(k) || !soldiersNear(p.x, p.z, siteReach(d))) return;
  G.scn.own[k] = 1;
  siteBody(k, siteSolid(k));
  LAYOUT.ver++;
  FLOW.dirty = true;
  flowGridEdited();
  const gold = deposit(HUMAN, 'gold', d.gold ?? 0);
  runGain(IN.camp, gold, 0);
  if (d.loot) lootRoll(d.loot, p.x, p.z);
  EV.emit(E.cacheOpen, p.x, 0, p.z, gold, k);
}

/** A held tower shoots the nearest awake zombie in range. */
function towerShot(k: number): void {
  const p = LAYER.sites[k];
  const n = zGather(p.x, p.z, MAP_SITE.tower.range);
  const hits = zHits();
  const d2 = zHitD2();
  let best = -1;
  for (let h = 0; h < n; h++) if (Z.state[hits[h]] === ZSTATE.active && (best < 0 || d2[h] < d2[best])) best = h;
  if (best < 0) return;
  const i = hits[best];
  G.scn.cd[k] = MAP_SITE.tower.period;
  EV.emit(E.siteShot, Z.x[i], 1, Z.z[i], k);
  zDamage(i, MAP_SITE.tower.dmg, MAP_SITE.tower.atk);
}

/** A held trap drops its rocks on a crowd: damage and a stun. */
function rockfall(k: number): void {
  const p = LAYER.sites[k];
  const T = MAP_SITE.trap;
  if (zombiesNear(p.x, p.z, T.r, true) < T.crowd) return;
  G.scn.cd[k] = T.cd;
  EV.emit(E.rockfall, p.x, 0, p.z, 0, k);
  const n = zGather(p.x, p.z, T.r);
  const hits = zHits();
  for (let h = 0; h < n; h++) Z.stun[hits[h]] = Math.max(Z.stun[hits[h]], T.stun);
  zDamageArea(p.x, p.z, T.r, T.dmg, 'siege');
}

/** Heals our soldiers by hps over dt within r of (x, z). */
function healNear(x: number, z: number, r: number, hps: number, dt: number): void {
  const r2 = r * r;
  for (const s of SOL) if (s.alive && !s.dying && (s.x - x) ** 2 + (s.z - z) ** 2 <= r2) mend(s, hps * dt);
}

/** Sanctum zones that are on heal the soldiers standing in them. */
function sanctums(dt: number): void {
  const doc = LAYER.doc;
  if (!doc) return;
  let mask = 0;
  doc.zones.forEach((zn, k) => {
    if (zn.kind === 'sanctum') mask |= 1 << k;
  });
  mask &= G.scn.zones;
  if (!mask) return;
  for (const s of SOL) {
    if (!s.alive || s.dying) continue;
    const c = cellIdx(s.x, s.z);
    if (c >= 0 && gZone[c] & mask) mend(s, ZONE.sanctum.heal * dt);
  }
}

/** Per step: cooldowns and shots every step, captures, caches and healing every MAP_SITE.every steps. */
export function siteStep(dt: number): void {
  const doc = LAYER.doc;
  if (!doc || !G.founded) return;
  const sc = G.scn;
  const check = G.step % MAP_SITE.every === 0;
  const span = dt * MAP_SITE.every;
  for (let k = 0; k < doc.sites.length; k++) {
    const kind = doc.sites[k].kind;
    sc.cd[k] = Math.max(0, sc.cd[k] - dt);
    if (kind === 'tower' && sc.own[k] && sc.cd[k] <= 0) towerShot(k);
    if (check) siteCheck(k, kind, span);
  }
  if (!check) return;
  domainStep();
  if (sc.zones) sanctums(span);
}

// A lost vein keeps its cooldown, so repeated captures cannot mint a second reward.
function mineYield(k: number): void {
  const mine = LAYER.doc?.sites[k].appearance;
  if (mine === 'iron-mine') {
    G.mats.scrap += MAP_SITE.iron.scrap;
    G.scn.cd[k] = MAP_SITE.iron.cd;
  } else if (mine === 'gem-mine') {
    grantJewel();
    G.scn.cd[k] = MAP_SITE.gem.cd;
  } else if (mine === 'arcane-mine') {
    grantJewel();
    G.scn.cd[k] = ARCANE_BOON.mine.shard;
  }
}

/** Landmark k's periodic check: a treasure opens, the rest are captured or lost, then a held trap or shrine acts. */
function siteCheck(k: number, kind: SiteKind, span: number): void {
  const sc = G.scn;
  if (kind === 'seat') return;
  if (kind === 'cache') {
    if (!sc.own[k]) openCache(k);
    return;
  }
  capture(k, span);
  if (!sc.own[k]) return;
  const p = LAYER.sites[k];
  if (kind === 'mine' && sc.cd[k] === 0) mineYield(k);
  if (kind === 'trap' && sc.cd[k] <= 0) rockfall(k);
  if (kind === 'shrine') healNear(p.x, p.z, MAP_SITE.shrine.r, MAP_SITE.shrine.heal, span);
}

/** A raid on landmark k: undefended, it falls at once. */
export function raidSite(k: number): void {
  const p = LAYER.sites[k];
  if (G.scn.own[k] && !soldiersNear(p.x, p.z, siteReach(siteDoc(k)))) setOwn(k, 0);
}

/** Gold and wood per economy tick from the held mines and lumber camps. */
export function siteIncome(): { gold: number; wood: number } {
  const out = { gold: 0, wood: 0 };
  LAYER.doc?.sites.forEach((s, k) => {
    if (!G.scn.own[k]) return;
    if (s.kind === 'mine') out.gold += MAP_SITE.mine.gold;
    if (s.kind === 'lumber') out.wood += MAP_SITE.lumber.wood;
  });
  return out;
}
