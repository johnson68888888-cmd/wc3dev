// Presentation of a soldier's promotion: a small glow and a message.
import { EVENT_FX } from '../data/event-fx.ts';
import { RANKS } from '../data/units.ts';
import { msg } from '../hud/state.ts';
import { E } from '../sim/events.ts';
import { type OnEvent, play } from './fx-play.ts';

/** E.promoted: (x, z) the soldier, `rank` its new rank (1-based); merged into present.ts's table. */
export const RANK_ON: readonly [number, OnEvent][] = [
  [
    E.promoted,
    (x, y, z, rank) => {
      const r = RANKS[rank - 1];
      if (!r) return;
      play(EVENT_FX.promoted, x, y, z);
      msg(`一名士兵晋升为${r.name}`, 'good');
    },
  ],
];
