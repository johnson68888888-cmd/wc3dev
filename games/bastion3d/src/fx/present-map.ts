// Presentation of a hand-made map's events (scenario/): landmarks taken and lost, tower bolts, rockfalls, caches,
// map messages, zones and the sky; the horde commander's charges and its rot spreading toward a new nest.
import { BLD } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { CAMPS, campTitle } from '../data/camps.ts';
import { EVENT_FX, type FxRecipe, STAG_FX } from '../data/event-fx.ts';
import { frontierSite } from '../data/frontier.ts';
import { LORD_RANK, lordOf } from '../data/lords.ts';
import { MAP_FX, ZONE_SAY } from '../data/map-layer.ts';
import { MUTATION_KEYS, MUTATIONS } from '../data/mutations.ts';
import { SITE_BONUS } from '../data/site-bonus.ts';
import { industryProgress } from '../hud/horde-progress.ts';
import { msg } from '../hud/state.ts';
import { t } from '../i18n/t.ts';
import { alertHit } from '../minimap/alerts.ts';
import { LAYER, siteName } from '../scenario/layer-gen.ts';
import { E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { CAMP } from '../world/grid.ts';
import { inSight } from '../world/vision.ts';
import { campLord } from '../zombies/lord-camps.ts';
import { domainHerald } from './domain-watch.ts';
import { type OnEvent, play } from './fx-play.ts';
import { CALAMITY_ON } from './present-calamity.ts';
import { campClearedMsg, hordeChargeMsg, rotSpreadMsg } from './present-logic.ts';

/** m from the command center the rot warning points at, toward the new nest. */
const ROT_WARN_R = 40;

/** What a cleared camp paid; a field boss is named. */
function clearedMsg(gold: number, k: number): string {
  const rank = campLord(k);
  if (rank === LORD_RANK.caldera) return t`焚山之主已倒下！+${gold} 金币，解锁首领祭坛，可招募熔岩巨像和焚山之主`;
  if (rank === LORD_RANK.empress) return t`深渊女帝已倒下！+${gold} 金币，解锁首领祭坛，可招募沉舰铁卫和深渊女帝`;
  if (rank === LORD_RANK.stag) return t`荆冠鹿王已倒下！+${gold} 金币，解锁首领祭坛，可招募古树卫士和荆冠鹿王`;
  if (rank === LORD_RANK.emperor)
    return t`苍翼龙皇已倒下！+${gold} 金币，解锁首领祭坛，可招募苍翼裁决者、山岳泰坦、星陨亚龙和苍翼龙皇`;
  if (rank === LORD_RANK.arcane) return t`万法之主已倒下！+${gold} 金币，解锁首领祭坛，可招募五位大魔导和万法之主`;
  if (rank) return t`${lordOf(rank)?.name}已倒下！+${gold} 金币`;
  const c = G.camps[k];
  return campClearedMsg(campTitle(c), gold, c?.refilledAt ? 0 : CAMPS.tiers[c?.tier ?? 0].xp);
}

/** The stag fights in the wild: what the player's side can't see makes no sound either. */
function stagFx(r: FxRecipe, x: number, z: number): void {
  if (inSight(x, z)) play(r, x, 0, z);
}

/** Merged into present.ts's table. */
export const MAP_ON: readonly [number, OnEvent][] = [
  [
    E.sighting,
    (x, pct, z, stage, id) => {
      const b = BLD[id];
      if (!b?.alive || !inspectable(b)) return;
      const task = industryProgress(b);
      const name = b.def.name;
      if (stage >= 2 && task) {
        msg(t`侦察预警 · ${name}正在${task.title} ${pct}% · 摧毁可中断`, 'warn', { x, z });
        alertHit(x, z, G.time);
      } else if (b.def.key === 'T03') msg(t`发现禁忌祭坛 · 摧毁可阻断仪式`, 'warn', { x, z });
      else if (b.def.key === 'R03') msg(t`发现灵魂收割塔 · 摧毁可削减灵魂收入`, 'warn', { x, z });
      else msg(t`侦察发现 · ${name}`, 'warn', { x, z });
    },
  ],
  [
    E.hordeCharge,
    (x, _y, z, side, n) => {
      msg(hordeChargeMsg(side, n), 'warn', { x, z });
      alertHit(x, z, G.time);
    },
  ],
  [E.stagWarn, (x, _y, z, _v, k) => stagFx(STAG_FX.warn[k], x, z)],
  [E.stagStrike, (x, _y, z, _v, k) => stagFx(STAG_FX.strike[k], x, z)],
  [E.mutationStart, (_x, _y, _z, _v, id) => msg(t`尸潮开始研究${MUTATIONS[MUTATION_KEYS[id]].name}`, 'warn')],
  [
    E.mutated,
    (x, _y, z, _v, id) => {
      if (!inSight(x, z)) return;
      const d = MUTATIONS[MUTATION_KEYS[id]];
      msg(t`尸潮变异：${d.name}，${d.tip}`, 'warn');
    },
  ],
  [
    E.rotSpread,
    (_x, _y, _z, mrad) => {
      // only the bearing: the spot itself shows once scouted
      const x = CAMP.x + Math.cos(mrad / 1000) * ROT_WARN_R;
      const z = CAMP.z + Math.sin(mrad / 1000) * ROT_WARN_R;
      msg(rotSpreadMsg(mrad), 'warn', { x, z });
      alertHit(x, z, G.time);
    },
  ],
  [
    E.campCleared,
    (x, _y, z, gold, k) => {
      play(EVENT_FX.campCleared, x, 0, z);
      msg(clearedMsg(gold, k), 'good');
    },
  ],
  [
    E.siteTaken,
    (x, y, z, _v, k) => {
      play(MAP_FX.siteTaken, x, y, z);
      const site = LAYER.doc?.sites[k];
      const type = site && frontierSite(site);
      msg(t`占领了${siteName(k)}${type ? t`，${SITE_BONUS[type]}` : ''}`, 'good', { x, z });
    },
  ],
  [
    E.siteLost,
    (x, y, z, _v, k) => {
      play(MAP_FX.siteLost, x, y, z);
      msg(t`${siteName(k)}被尸潮夺走了`, 'warn', { x, z });
    },
  ],
  [
    E.domainWon,
    (x, y, z, gold, row) => {
      play(MAP_FX.siteTaken, x, y, z);
      domainHerald(gold, row);
    },
  ],
  [E.siteShot, (x, y, z) => play(MAP_FX.siteShot, x, y, z)],
  [E.rockfall, (x, y, z) => play(MAP_FX.rockfall, x, y, z)],
  [
    E.cacheOpen,
    (x, y, z, gold, k) => {
      play(MAP_FX.cacheOpen, x, y, z);
      msg(gold > 0 ? t`打开了${siteName(k)}：获得 ${gold} 金币` : t`打开了${siteName(k)}`, 'good', { x, z });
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
  ...CALAMITY_ON,
];
