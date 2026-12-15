// Quest gear: some purple drops carry a sealed condition; meeting it awakens the item. Balance changes go here.

/** A quest: the hint the item shows while sealed; the rest are its numbers. */
export interface QuestDef {
  hint: string;
}
const QUEST_TABLE = {
  /** night credit: stuns (including freeze) and hits from Bladestorm */
  dawn: { hint: '一夜内击晕、冰冻或用剑刃风暴命中僵尸 100 次', need: 100 },
  /** the hero lives through a whole night without being hit */
  unhurt: { hint: '一整夜英雄不受任何伤害' },
  /** the hero kills a boss while below `hp` of its health */
  brink: { hint: '英雄血量低于 20% 时击杀尸王', hp: 0.2 },
} as const satisfies Record<string, QuestDef & Record<string, number | string>>;
export type QuestKey = keyof typeof QUEST_TABLE;
export const QUEST: typeof QUEST_TABLE = QUEST_TABLE;
export const QUEST_KEYS = Object.keys(QUEST_TABLE) as QuestKey[];

/** Odds that a purple, uncursed, non-set drop carries a quest (one draw for them); awakened affixes × mult. */
export const QUESTS = { chance: 0.15, mult: 1.3 } as const;
