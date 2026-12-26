// Foley choices by move slot. Finishers use the track's strike index for all contacts, seconds for anticipation.
import type { BattleClip } from './battle-sound.ts';
import type { LegionId } from './foe-stats.ts';

type Gesture = readonly [wind: BattleClip | null, release: BattleClip, impact: BattleClip];
export const GESTURES: Record<string, readonly Gesture[]> = {
  F02: [
    ['unit-F02-order', 'throw-F02-A', 'strike-F02-A'],
    ['ready-F02-Q', 'throw-F02-Q', 'strike-F02-Q'],
    ['ready-F02-W', 'throw-F02-W', 'strike-F02-W'],
  ],
  F04: [
    ['unit-F04-select', 'throw-F04-A', 'strike-F04-A'],
    ['ready-F04-Q', 'throw-F04-Q', 'strike-F04-Q'],
    ['unit-F04-order', 'throw-F04-W', 'strike-F04-W'],
  ],
  F06: [
    ['unit-F06-order', 'throw-F06-A', 'strike-F06-A'],
    ['unit-F06-select', 'throw-F06-Q', 'strike-F06-Q'],
    ['ready-F06-W', 'throw-F06-W', 'strike-F06-W'],
  ],
  F08: [
    ['unit-F08-select', 'throw-F08-A', 'strike-F08-A'],
    ['ready-F08-Q', 'throw-F08-Q', 'strike-F08-Q'],
    ['unit-F08-order', 'throw-F08-W', 'strike-F08-W'],
  ],
  U01: [
    [null, 'atk-smash', 'atk-rock'],
    ['body-giant-step', 'atk-fist', 'cast-stomp'],
  ],
  U02: [
    ['unit-U02-select', 'atk-spit', 'atk-acid'],
    ['unit-U02-order', 'atk-oil', 'cast-poison'],
  ],
  U03: [
    ['walk-hover', 'atk-flurry', 'atk-soft'],
    ['unit-U03-select', 'atk-flurry', 'atk-crit'],
  ],
  U04: [
    [null, 'atk-pincer', 'atk-steel'],
    ['body-bug-step', 'atk-pincer', 'atk-rock'],
  ],
  U05: [
    [null, 'atk-blood', 'atk-soft'],
    ['unit-U05-select', 'atk-web', 'cast-harvest'],
  ],
  U06: [
    [null, 'atk-dark', 'atk-burst'],
    ['unit-U06-select', 'atk-dark', 'cast-flare-burn'],
  ],
  S02: [
    [null, 'atk-claw', 'atk-bloodhit'],
    ['unit-S02-select', 'atk-claw2', 'atk-bloodhit2'],
  ],
  S04: [
    [null, 'atk-jaw', 'atk-bloodhit'],
    ['walk-hoof', 'atk-ram', 'atk-jaw'],
  ],
  S06: [
    [null, 'atk-smash', 'atk-bloodhit'],
    ['unit-S06-select', 'atk-smash', 'atk-bloodhit2'],
  ],
  E02: [
    [null, 'atk-sword2', 'atk-steel'],
    ['atk-draw', 'atk-hammer', 'cast-stomp'],
    ['cast-F08', 'atk-net', 'atk-steel'],
    ['unit-E02-select', 'atk-maul', 'cast-awake-forge'],
  ],
  E04: [
    ['unit-E04-order', 'atk-jaw', 'atk-soft'],
    ['unit-E04-select', 'atk-jaw', 'atk-bloodhit'],
    ['walk-hoof', 'cast-dash', 'atk-jaw'],
    [null, 'unit-wolf-select', 'cast-echo'],
  ],
  E06: [
    [null, 'atk-dark', 'atk-burst'],
    ['unit-E06-order', 'cast-echo', 'atk-shock'],
    ['unit-E06-select', 'atk-flurry', 'atk-burst'],
    ['cast-deathaura', 'atk-dark', 'cast-harvest'],
  ],
  C01: [
    [null, 'atk-hammer', 'atk-oilhit'],
    ['unit-C01-order', 'atk-fire', 'cast-sun-impact'],
    ['unit-C01-select', 'atk-oil', 'cast-flare-burn'],
    ['cast-F02', 'atk-fire', 'cast-awake-forge'],
  ],
  C02: [
    [null, 'atk-spear', 'atk-soft'],
    ['unit-C02-select', 'atk-spear', 'atk-bloodhit'],
    ['unit-C02-order', 'atk-net', 'atk-web'],
    ['cast-F04', 'atk-web', 'atk-rock'],
  ],
} satisfies Record<LegionId, readonly Gesture[]>;

type Accent = readonly [clip: BattleClip, db: number, prelude: number, strike?: number];
export const FINISHERS: Record<string, readonly Accent[]> = {
  F02: [
    ['unit-F02-select', 0, 0],
    ['cast-F02', -8, 0.39],
    // His grunt crests 0.98 s into the take, just before the hammer lands at 3.10 s.
    ['unit-F02-order', 0, 2.115],
    ['atk-shell', -11, 2.66],
    ['cast-F02-hit', -2, 0, 0],
    ['atk-rock', -11, 0, 4],
    ['atk-rock', -12, 0, 10],
  ],
  F04: [
    ['cast-F04', -3, 0],
    ['atk-net', -4, 1.2],
    ['atk-arrow', -10, 1.63],
    ['cast-F04-hit', -2, 0, 0],
    ['atk-web', -9, 0, 1],
    ['cast-F04-burst', -2, 0, 2],
    ['atk-bloodhit2', -9, 0, 2],
    ['unit-F04-select', -11, 0.17],
  ],
  F06: [
    ['cast-F06', -4, 0],
    ['atk-fire', -9, 2.03],
    ['atk-frost', -9, 2.19],
    ['atk-dark', -7, 2.35],
    ['cast-harvest', -6, 0, 0],
    ['cast-F06-hit', -1, 0, 4],
    ['atk-blast', -6, 0, 4],
    ['unit-F06-select', -6, 0.22],
    ['unit-F06-order', -7, 2.2],
  ],
  F08: [
    ['cast-F08', -4, 0],
    ['atk-steel', -3, 0, 0],
    ['atk-shell', -6, 0, 1],
    ['atk-smash', -4, 0, 2],
    ['cast-F08-hit', -1, 0, 3],
    ['atk-acid', -8, 0, 4],
    ['atk-acid', -12, 0, 5],
    ['atk-acid', -13, 0, 6],
    ['unit-F08-order', -6, 0.14],
  ],
};
