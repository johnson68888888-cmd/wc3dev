// Building presentation: spike releases, flesh impacts and the remains of a collapsed building.
import { Snd } from '../audio/sound.ts';
import { twangAt } from '../audio/sound-at.ts';
import { BLD } from '../buildings/buildings.ts';
import { dropRemains } from '../buildings/remains-view.ts';
import { ACK } from '../data/ack.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { EVENT_FX, EVENT_PICK } from '../data/event-fx.ts';
import { HORDE_ART } from '../data/horde-art.ts';
import { BLD_MATERIAL } from '../data/material.ts';
import { SHOTS } from '../data/shots.ts';
import { UDEF } from '../data/units.ts';
import { scorchAt } from '../fire/scorch-view.ts';
import { msg } from '../hud/state.ts';
import { releaseBoss } from '../legion/birth.ts';
import { fedSite } from '../legion/site-state.ts';
import { inView } from '../render/in-view.ts';
import { E } from '../sim/events.ts';
import { exitDoor } from '../units/exit-view.ts';
import { UNIT_KEYS } from '../units/units.ts';
import { cellIdx, gBld } from '../world/grid.ts';
import { type OnEvent, play } from './fx-play.ts';
import { R } from './particles.ts';
import { ruinPlan, trainedMsg } from './present-logic.ts';

/** The launch event covers both soldier and building targets (shotT only covers the latter). */
function releaseBolt(x: number, _y: number, z: number, scale: number): void {
  if (!Snd.atlasReady) twangAt(x, z, scale);
  if (scale !== Math.fround(SHOTS.bolt.scale)) return;
  const b = BLD[gBld[cellIdx(x, z)]];
  if (!b?.seen || b.def.key !== 'spike' || b.x !== x || b.z !== z) return;
  const [dx, h, dz] = HORDE_ART.tip;
  play(HORDE_ART.flash, x + dx, h, z + dz);
}

export function upgradeDust(x: number, z: number): void {
  play(EVENT_FX.wallUpgraded, x, 0, z);
}
function ruin(x: number, _y: number, z: number, _v: number, id: number): void {
  const b = BLD[id];
  const def = b.def;
  const { big, say } = ruinPlan(def, b.lv > 1 ? BLD_RULES.manorZombies : BLD_RULES.houseZombies);
  if (BLD_MATERIAL[def.key] === 'flesh') {
    if (b.seen) {
      play(EVENT_FX.fleshRuin, x, 0, z, def.w);
      scorchAt(x, z, def.w);
      dropRemains(x, z, def.w);
    }
  } else play(big ? EVENT_FX.bigRuin : EVENT_FX.ruin, x, 0, z, def.w);
  if (say) msg(say.text, say.tone);
}

export function buildingHit(x: number, z: number, dmg: number, id: number): void {
  const { def, seen } = BLD[id];
  if (BLD_MATERIAL[def.key] === 'flesh') {
    if (seen && inView(x, z, def.w)) play(EVENT_FX.zombieHitHard, x, def.h * R(), z);
    return;
  }
  const w = def.w;
  if (def.wall && seen && BLD[id].hp < BLD[id].mhp * 0.65 && R() < 0.22) play(EVENT_FX.wallChip, x, 0.62, z);
  if (R() < EVENT_PICK.bldDust) play(EVENT_FX.bldHitDust, x + (R() - 0.5) * w, 0, z + (R() - 0.5) * w);
  if (dmg >= EVENT_PICK.bldHardHit) play(EVENT_FX.bldHitHard, x, 0, z);
}
export const BUILDING_ON: readonly [number, OnEvent][] = [
  [E.unitExit, releaseBoss],
  [E.siteFed, (_x, _y, _z, _v, id) => fedSite(id)],
  [
    E.trained,
    (x, _y, z, _v, kind) => {
      const key = UNIT_KEYS[kind];
      const d = UDEF[key];
      if (!d.hero) exitDoor(x, z);
      Snd.ack(key, ACK[key], 'select');
      msg(trainedMsg(d.name, !!d.hero), 'good');
    },
  ],
  [E.projFired, releaseBolt],
  [E.bldDestroyed, ruin],
  [
    E.placed,
    (x, _y, z, _v, id) => {
      const def = BLD[id].def;
      if (BLD_MATERIAL[def.key] !== 'flesh') play(def.wall ? EVENT_FX.wallPlaced : EVENT_FX.placed, x, 0, z);
    },
  ],
];
