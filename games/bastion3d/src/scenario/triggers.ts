// Triggers of a hand-made map (data/map-layer.ts): when they fire (nights, dawns, a landmark taken, a camp or every
// boss camp cleared, a time) and what they do (messages, spawns, zones, blood moon, weather, runes, rewards), plus
// the storm's bolts on the horde. Data only: a map never runs code. No three / DOM.

import type { MapAct, Trigger, When } from '../data/map-layer.ts';
import { LAYER_RULE } from '../data/map-layer.ts';
import { spawnWildRunes } from '../gear/runes.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { deposit } from '../sim/storage.ts';
import { zDamageArea } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { LAYER, layerIdx } from './layer-gen.ts';
import { mapSpawn } from './map-spawn.ts';
import { WX } from './scn-state.ts';
import { siteStep } from './sites.ts';

/** Sizes G.scn for the current map's layer (newGame, after freshState). */
export function mapReset(): void {
  const doc = LAYER.doc;
  const sc = G.scn;
  const n = doc?.sites.length ?? 0;
  sc.own = new Array(n).fill(0);
  sc.prog = new Array(n).fill(0);
  sc.cd = new Array(n).fill(0);
  sc.fired = new Array(doc?.triggers.length ?? 0).fill(false);
  sc.camp = [];
  sc.zones = 0;
  doc?.zones.forEach((zn, k) => {
    if (!zn.off) sc.zones |= 1 << k;
  });
}

/** Whether every-k / night-n style `w` matches night or dawn number `n`. */
function onClock(w: When, at: 'night' | 'dawn', n: number): boolean {
  if ('every' in w) return w.at === at && n >= w.from && (n - w.from) % w.every === 0;
  return at === 'night' ? 'night' in w && w.night === n : 'dawn' in w && w.dawn === n;
}

/** Whether fixed camp k is gone: cleared, or dropped near the command centre. */
function campGone(k: number): boolean {
  const row = G.scn.camp[k] ?? -1;
  return row < 0 || (G.camps[row]?.left ?? 0) <= 0;
}

/** Whether a one-time trigger's condition now holds. */
function due(w: When): boolean {
  const doc = LAYER.doc;
  if (!doc) return false;
  if ('site' in w) return G.scn.own[layerIdx(doc.sites, w.site)] === 1;
  if ('camp' in w) return G.scn.camp.length > 0 && campGone(layerIdx(doc.camps, w.camp));
  if ('bosses' in w) return G.scn.camp.length > 0 && doc.camps.every((c, k) => !c.boss || campGone(k));
  if ('time' in w) return G.time >= w.time;
  return false;
}

/** Switches zone `id` on or off. */
function zoneSet(id: string, on: boolean): void {
  const sc = G.scn;
  const z = layerIdx(LAYER.doc?.zones ?? [], id);
  sc.zones = on ? sc.zones | (1 << z) : sc.zones & ~(1 << z);
  const p = LAYER.zones[z];
  EV.emit(E.zoneSwitch, p.x, 0, p.z, on ? 1 : 0, z);
}

/** The night sky changes: a blood moon or a storm / blizzard. */
function sky(a: Extract<MapAct, { surge: unknown }> | Extract<MapAct, { weather: unknown }>): void {
  const sc = G.scn;
  if ('surge' in a) {
    sc.surge = a.surge;
    EV.emit(E.mapSky, 0, 0, 0, 0);
    return;
  }
  sc.wx = a.weather === 'storm' ? WX.storm : WX.blizzard;
  sc.stormT = LAYER_RULE.stormPeriod;
  EV.emit(E.mapSky, 0, 0, 0, sc.wx);
}

function act(a: MapAct, t: number, k: number, wave: number): void {
  if ('say' in a) EV.emit(E.mapSay, 0, 0, 0, a.tone === 'good' ? 1 : 0, t * 16 + k);
  else if ('spawn' in a) mapSpawn(a, wave);
  else if ('zone' in a) zoneSet(a.zone, a.on);
  else if ('surge' in a || 'weather' in a) sky(a);
  else if ('runes' in a) spawnWildRunes(a.runes);
  else {
    runGain(IN.other, deposit(HUMAN, 'gold', a.gold), deposit(HUMAN, 'wood', a.wood ?? 0));
  }
}

function run(tr: Trigger, t: number, wave: number): void {
  tr.do.forEach((a, k) => {
    act(a, t, k, wave);
  });
}

/** Dusk before wave n: the night's triggers. */
export function mapNight(n: number): void {
  LAYER.doc?.triggers.forEach((tr, t) => {
    if (onClock(tr.when, 'night', n)) run(tr, t, n);
  });
}

/** Dawn after wave n: the blood moon and weather end, then the dawn's triggers. */
export function mapDawn(n: number): void {
  const sc = G.scn;
  if (sc.surge || sc.wx) EV.emit(E.mapSky, 0, 0, 0, -1);
  sc.surge = 0;
  sc.wx = WX.none;
  LAYER.doc?.triggers.forEach((tr, t) => {
    if (onClock(tr.when, 'dawn', n)) run(tr, t, n);
  });
}

/** A storm bolt strikes an awake zombie picked at random (a few tries), hurting the crowd around it. */
function stormBolt(): void {
  for (let k = 0; k < 8 && Z.n > 0; k++) {
    const i = Math.floor(SR.map() * Z.n);
    if (Z.state[i] !== ZSTATE.active || Z.wave[i] <= 0) continue;
    EV.emit(E.lightning, Z.x[i], 0, Z.z[i]);
    zDamageArea(Z.x[i], Z.z[i], LAYER_RULE.stormR, LAYER_RULE.stormDmg, 'magic');
    return;
  }
}

/** Per step: landmarks, the storm, and the one-time triggers that became due. */
export function mapStep(dt: number): void {
  const doc = LAYER.doc;
  if (!doc || !G.founded) return;
  siteStep(dt);
  const sc = G.scn;
  if (sc.wx === WX.storm && G.night) {
    sc.stormT -= dt;
    if (sc.stormT <= 0) {
      sc.stormT += LAYER_RULE.stormPeriod;
      stormBolt();
    }
  }
  if (!doc.triggers.length || G.step % 10 !== 0) return;
  doc.triggers.forEach((tr, t) => {
    if (sc.fired[t] || !due(tr.when)) return;
    sc.fired[t] = true;
    run(tr, t, Math.max(1, G.wave));
  });
}
