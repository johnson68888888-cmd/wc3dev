// The story of the five calamities as the codex and the loading screen tell it, and what each is there for.
import { t } from '../i18n/t.ts';
import type { CalamityKind } from './calamity-nests.ts';

export const CALAMITY_STORY = [
  t`很久以前，哀恸天父有五个孩子，后来成了五场灾厄。苍翼龙皇把他们一一镇压，从此坐镇神庭，他自己就是那道锁。天父从此只剩哀恸，他掌管时间，却救不回他们。`,
  t`杀死龙皇，锁就断了。不去碰龙皇，天父也会在临死时用尽最后的力气，把时间拨回封印落下之前。`,
] as const;
/** What each does in a siege, and what helps against it. */
export const CALAMITY_DEEDS: Readonly<Record<CalamityKind, string>> = {
  K24: t`破城：直取城墙和塔群最密的一侧。别把部队挤在墙根，躲开掌印落点。`,
  N01: t`切后排：专挑远程、法师和炮塔阵地。受伤过半会觉醒为蚀星之神，分散站位能少受损失。`,
  V12: t`耗人海：扑向兵力最厚的一路并吸血。受伤过半会觉醒为血翼真祖，集中火力压住她的回血。`,
  M33: t`偷家：钻地绕过正面，打矿场、伐木场和薄弱入口。后方留一支守军。`,
  R01: t`凿阵：直冲重甲前排和机械防线。看见直线预警就让开。`,
};
