// The one skill of each legion troop: its blow and what that leaves behind.
import { t } from '../i18n/t.ts';
import { blowAt, CLIP, type HostMove } from './host-blows.ts';
import type { Strike } from './legion.ts';

const cast = (
  duration: number,
  name: string,
  text: string,
  events: Strike[],
  more: Partial<HostMove> = {},
): HostMove => ({
  index: CLIP.cast,
  duration,
  skill: { name, amount: events[0].amount, cd: 7, text },
  events,
  ...more,
});
const SHAKE = cast(
  2.44,
  t`负城震击`,
  t`双拳砸地，2.25 米内受 91 伤害并被震退 3 米。`,
  [blowAt(1.1468, 2.25, 91.2, { push: 3 })],
  { fx: 'shake' },
);
const SPEW = cast(
  2.81,
  t`腐液轰击`,
  t`毒囊落地造成 91 伤害，留下 2.25 米毒池，3 秒内每半秒 14 伤害。`,
  [blowAt(1.97543, 2.25, 91.2, { pool: 14 })],
  { fx: 'spew' },
);
const DIVE = cast(
  1.75,
  t`折翼俯冲`,
  t`拔高后俯冲 8 米内的一名敌人，2.25 米内受 91 伤害。`,
  [blowAt(0.88, 2.25, 91.2)],
  {
    range: 8,
    fx: 'dive',
    troops: 1,
    rush: [0.62, 0.86],
    lift: [
      [0, 0],
      [0.55, 1.5],
      [0.62, 1.55],
      [0.86, 0],
    ],
    beat: [
      [0, 0],
      [0.42, 0.3],
      [0.64, 0.34],
      [0.88, 0.465],
      [1.75, 1],
    ],
  },
);
const AMBUSH = cast(
  2,
  t`裂土合钳`,
  t`钻入地下，从 7 米内一名敌人脚下破土夹击，2.25 米内受 91 伤害并眩晕 0.8 秒。`,
  [blowAt(1.12, 2.25, 91.2, { stop: 0.8 })],
  {
    range: 7,
    troops: 1,
    fx: 'burrow',
    rush: [0.46, 0.96],
    lift: [
      [0.08, 0],
      [0.44, -2],
      [0.98, -2],
      [1.1, 0],
    ],
    beat: [
      [0, 0],
      [0.44, 0.2],
      [0.98, 0.32],
      [1.12, 0.45],
      [2, 1],
    ],
  },
);
const SEW = cast(
  2.42,
  t`绯月缝魂`,
  t`红线把目标缝在原地，2.25 米内受 91 伤害并定身 1.2 秒。`,
  [blowAt(1.70126, 2.25, 91.2, { stop: 1.2 })],
  { fx: 'sew' },
);
const WISPS = cast(
  2.65,
  t`引魂召火`,
  t`魂火命中造成 91 伤害，随后三团鬼火依次坠下，每团 32 伤害。`,
  [blowAt(1.86295, 2.25, 91.2, { wisps: 32 })],
  { fx: 'lure' },
);
const REND = cast(
  1.89,
  t`错臂撕扯`,
  t`两次撕扯各 46 伤害，每次破甲 3 点，持续 5 秒，最多 6 点。`,
  [blowAt(0.8694, 2.25, 45.6, { sunder: 3 }), blowAt(1.29465, 2.25, 45.6, { sunder: 3 })],
  { fx: 'rend' },
);
const TACKLE = cast(
  1.31,
  t`追猎扑咬`,
  t`扑倒目标，2.25 米内受 91 伤害并倒地 0.9 秒。`,
  [blowAt(0.6026, 2.25, 91.2, { stop: 0.9 })],
  { fx: 'tackle' },
);
const TWIN = cast(
  2.13,
  t`左右连击`,
  t`左右两拳各 46 伤害，第二拳眩晕 0.8 秒。`,
  [blowAt(0.74976, 2.25, 45.6), blowAt(1.33338, 2.25, 45.6, { stop: 0.8 })],
  { fx: 'twin' },
);

export const TROOP_SKILLS: Readonly<Record<string, { moves: readonly HostMove[] }>> = {
  U01: { moves: [SHAKE] },
  U02: { moves: [SPEW] },
  U03: { moves: [DIVE] },
  U04: { moves: [AMBUSH] },
  U05: { moves: [SEW] },
  U06: { moves: [WISPS] },
  S02: { moves: [REND] },
  S04: { moves: [TACKLE] },
  S06: { moves: [TWIN] },
};
