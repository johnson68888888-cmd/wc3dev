// Achievements across games (achievements.ts checks them at a game's end). `kind` picks the predicate, `n` its
// threshold. Balance changes go here.

/** kind: win = a win; winDiff = a win on difficulty index n (data/game.ts DIFFICULTIES) or higher; kills = n zombies
 *  killed in one game; noLoss = a win with no building lost; legendary = n top-quality items dropped in one game. */
export type AchKind = 'win' | 'winDiff' | 'kills' | 'noLoss' | 'legendary';
export interface AchDef {
  id: string;
  name: string;
  desc: string;
  kind: AchKind;
  n: number;
}

export const ACHIEVEMENTS = [
  { id: 'firstWin', name: '黎明', desc: '赢得一局', kind: 'win', n: 0 },
  { id: 'nightmare', name: '噩梦终结者', desc: '在噩梦难度赢得一局', kind: 'winDiff', n: 3 },
  { id: 'hell', name: '永夜破晓', desc: '在地狱难度击败哀恸天父并获胜', kind: 'winDiff', n: 4 },
  { id: 'slayer', name: '千尸斩', desc: '一局击杀 1000 只僵尸', kind: 'kills', n: 1000 },
  { id: 'intact', name: '固若金汤', desc: '赢得一局且不损失任何建筑', kind: 'noLoss', n: 0 },
  { id: 'legend', name: '传奇初现', desc: '一局中获得一件传奇装备', kind: 'legendary', n: 1 },
] as const satisfies readonly AchDef[];
