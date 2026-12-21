// Event handlers that play an effect recipe and voice callout at the event's point; merged into present.ts's table.
import { hordeRankCall } from '../audio/horde-voice.ts';
import { EVENT_FX } from '../data/event-fx.ts';
import { E } from '../sim/events.ts';
import { type OnEvent, play } from './fx-play.ts';
import { strikeFx } from './siege-strokes.ts';

export const PLAY_ON: readonly [number, OnEvent][] = [
  [
    E.bossImpact,
    (x, _y, z) => {
      play(EVENT_FX.bossImpact, x, 0, z);
      strikeFx(E.bossImpact, x, z);
    },
  ],
  [E.bossEcho, (x, _y, z) => strikeFx(E.bossEcho, x, z)],
  [
    E.rankStrike,
    (x, yaw, z, scale, rank) => {
      strikeFx(rank, x, z, yaw, scale);
      hordeRankCall(rank, x, z);
    },
  ],
  [E.bossRoar, () => play(EVENT_FX.bossRoar, 0, 0, 0)],
  [
    E.bloatBurst,
    (x, _y, z, r, burning) => play(burning ? EVENT_FX.bloatBurstBurning : EVENT_FX.bloatBurst, x, 0, z, r),
  ],
  [E.lightning, (x, _y, z) => play(EVENT_FX.lightning, x, 0, z)],
];
