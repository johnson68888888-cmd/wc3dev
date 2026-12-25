// Event handlers that play an effect recipe and voice callout at the event's point; merged into present.ts's table.
import { hordeRankCall } from '../audio/horde-voice.ts';
import { EVENT_FX } from '../data/event-fx.ts';
import { E } from '../sim/events.ts';
import { acidMark } from './blood-view.ts';
import { type OnEvent, play } from './fx-play.ts';
import { burstFx, strikeFx } from './siege-strokes.ts';

/** By what died: a bloater, one on fire, a stone breaker. */
const BURSTS = [
  [EVENT_FX.bloatBurst, 'venom'],
  [EVENT_FX.bloatBurstBurning, 'fireVenom'],
  [EVENT_FX.breakerBurst, 'rubble'],
] as const;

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
    (x, _y, z, r, how) => {
      const [recipe, kind] = BURSTS[how];
      play(recipe, x, 0, z, r);
      burstFx(kind, x, z, r);
    },
  ],
  [
    E.deadRise,
    (x, _y, z) => {
      play(EVENT_FX.deadRise, x, 0, z);
      burstFx('grave', x, z, 1);
    },
  ],
  [
    E.acidLand,
    (x, _y, z) => {
      acidMark(x, z);
      burstFx('acid', x, z, 0.9);
    },
  ],
  [E.lightning, (x, _y, z) => play(EVENT_FX.lightning, x, 0, z)],
];
