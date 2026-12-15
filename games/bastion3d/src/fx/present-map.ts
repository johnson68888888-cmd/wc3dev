// Presentation of a hand-made map's events (scenario/): landmarks taken and lost, tower bolts, rockfalls, caches,
// map messages, zones and the sky; and the horde commander's charges.
import { MAP_FX, MAP_SITE, ZONE_SAY } from '../data/map-layer.ts';
import { msg } from '../hud/state.ts';
import { alertHit } from '../minimap/alerts.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { type OnEvent, play } from './fx-play.ts';
import { hordeChargeMsg } from './present-logic.ts';

/** The landmark's own name, or its kind's. */
function siteName(k: number): string {
  const d = LAYER.doc?.sites[k];
  return d ? (d.name ?? MAP_SITE[d.kind].name) : '地标';
}

/** Merged into present.ts's table. */
export const MAP_ON: readonly [number, OnEvent][] = [
  [
    E.hordeCharge,
    (x, _y, z, side, n) => {
      msg(hordeChargeMsg(side, n), 'warn', { x, z });
      alertHit(x, z, G.time);
    },
  ],
  [
    E.siteTaken,
    (x, y, z, _v, k) => {
      play(MAP_FX.siteTaken, x, y, z);
      msg(`占领了${siteName(k)}`, 'good', { x, z });
    },
  ],
  [
    E.siteLost,
    (x, y, z, _v, k) => {
      play(MAP_FX.siteLost, x, y, z);
      msg(`${siteName(k)}被尸潮夺走了`, 'warn', { x, z });
    },
  ],
  [E.siteShot, (x, y, z) => play(MAP_FX.siteShot, x, y, z)],
  [E.rockfall, (x, y, z) => play(MAP_FX.rockfall, x, y, z)],
  [
    E.cacheOpen,
    (x, y, z, gold, k) => {
      play(MAP_FX.cacheOpen, x, y, z);
      msg(gold > 0 ? `打开了${siteName(k)}：获得 ${gold} 金币` : `打开了${siteName(k)}`, 'good', { x, z });
    },
  ],
  [
    E.mapSay,
    (_x, _y, _z, good, id) => {
      const a = LAYER.doc?.triggers[id >> 4]?.do[id & 15];
      if (a && 'say' in a) msg(a.say, good ? 'good' : 'warn');
    },
  ],
  [
    E.zoneSwitch,
    (x, y, z, on, k) => {
      const zn = LAYER.doc?.zones[k];
      if (!zn) return;
      play(MAP_FX.zoneSwitch, x, y, z);
      msg(ZONE_SAY[zn.kind][on ? 0 : 1], on ? 'warn' : 'good', { x, z });
    },
  ],
  [E.mapSky, (x, y, z, sky) => sky >= 0 && play(MAP_FX.sky, x, y, z)],
];
