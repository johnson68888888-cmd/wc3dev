// Achievements across games (achievements.ts checks them at a game's end). `kind` picks the predicate, `n` its
// threshold. Balance changes go here.

/** kind: win = a win; winDiff = a win on difficulty index n (data/game.ts DIFFICULTIES) or higher; finale = one
 *  after the last chapter of hell; kills = n zombies
 *  killed in one game; noLoss = a win with no building lost; legendary = n top-quality items dropped in one game. */
import { t } from '../i18n/t.ts';

export type AchKind = 'win' | 'winDiff' | 'finale' | 'kills' | 'noLoss' | 'legendary';
export interface AchDef {
  id: string;
  name: string;
  desc: string;
  kind: AchKind;
  n: number;
}

export const ACHIEVEMENTS = [
  { id: 'firstWin', name: t`黎明`, desc: t`赢得一局`, kind: 'win', n: 0 },
  { id: 'nightmare', name: t`噩梦终结者`, desc: t`在噩梦难度赢得一局`, kind: 'winDiff', n: 3 },
  { id: 'hell', name: t`永夜破晓`, desc: t`在地狱难度打完终章「五灾齐世」`, kind: 'finale', n: 4 },
  { id: 'slayer', name: t`千尸斩`, desc: t`一局击杀 1000 只僵尸`, kind: 'kills', n: 1000 },
  { id: 'intact', name: t`固若金汤`, desc: t`赢得一局且不损失任何建筑`, kind: 'noLoss', n: 0 },
  { id: 'legend', name: t`传奇初现`, desc: t`一局中获得一件传奇装备`, kind: 'legendary', n: 1 },
] as const satisfies readonly AchDef[];
