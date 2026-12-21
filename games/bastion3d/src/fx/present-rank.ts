// Messages for the player's units and buildings: promotions and the first automatic takeover.
import { BLD } from '../buildings/buildings.ts';
import { EVENT_FX } from '../data/event-fx.ts';
import { RANKS, UDEF } from '../data/units.ts';
import { msg } from '../hud/state.ts';
import { t } from '../i18n/t.ts';
import { E } from '../sim/events.ts';
import { UNIT_KEYS } from '../units/units.ts';
import { type OnEvent, play } from './fx-play.ts';

/** E.promoted: (x, z) the soldier, `rank` its new rank (1-based); merged into present.ts's table. */
export const RANK_ON: readonly [number, OnEvent][] = [
  [
    E.takeover,
    (_x, mixed, _z, count, id) => {
      const name = id < 0 ? (mixed ? t`部队` : UDEF[UNIT_KEYS[-1 - id]].name) : mixed ? t`建筑` : BLD[id].def.name;
      msg(t`已接管：${name} ×${count}`);
    },
  ],
  [
    E.promoted,
    (x, y, z, rank) => {
      const r = RANKS[rank - 1];
      if (!r) return;
      play(EVENT_FX.promoted, x, y, z);
      msg(t`一名士兵晋升为${r.name}`, 'good');
    },
  ],
];
