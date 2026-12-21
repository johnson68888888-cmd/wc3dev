// First-time hints: one callout per moment, shown once ever (prefs.hintsSeen), pointing at a HUD element.

import { t } from '../i18n/t.ts';
import { HERO } from './hero.ts';

/** `on`: the trigger key hints.ts fires; `target`: CSS selector of the element the callout points at;
 *  `side`: which side of the target it sits on. */
export const HINTS = [
  {
    id: 'placed',
    on: 'placed',
    side: 'above',
    target: '#sel',
    text: t`建筑施工中：金色进度条走满才完工，悬停可看剩余秒数。选中建筑可升级、训练或拆除。`,
  },
  {
    id: 'waveWarn',
    on: 'waveWarn',
    side: 'below',
    target: '#c-wave',
    text: t`尸潮快到了：趁现在补城墙、布兵，等倒计时走完它们就会扑来。`,
  },
  {
    id: 'itemDrop',
    on: 'itemDrop',
    side: 'above',
    target: '#console',
    text: t`地上掉了装备：让英雄走过去捡起，在背包里穿戴。`,
  },
  {
    id: 'skillPoints',
    on: 'levelUp',
    side: 'above',
    target: '#card',
    text: t`点技能角标＋加点。悬停底排＋查看天赋，点同一项两次确认。`,
  },
  {
    id: 'lowGold',
    on: 'lowGold',
    side: 'below',
    target: '#c-gold',
    text: t`金币快没了：金币按轮结算入账，先存着，别空等。`,
  },
  {
    id: 'night',
    on: 'night',
    side: 'below',
    target: '#c-phase',
    text: t`夜幕降临：视野变短，精英随尸潮而来，守住阵地等天亮。`,
  },
  {
    id: 'heroFell',
    on: 'heroFell',
    side: 'above',
    target: '#card',
    text: t`英雄倒下了：回祭坛花 ${HERO.revive.gold} 金、${HERO.revive.wood} 木 就能复活，等级和装备都保留。`,
  },
  {
    id: 'popFull',
    on: 'popFull',
    side: 'below',
    target: '#c-pop',
    text: t`人口满了：造不出更多单位，先建造民居扩充人口上限。`,
  },
  {
    id: 'champion',
    on: 'champion',
    side: 'below',
    target: '#c-wave',
    text: t`这一波有冠军僵尸带队：让英雄集火它，别被它拖住阵线。`,
  },
] as const satisfies readonly {
  id: string;
  on: string;
  side: 'above' | 'below';
  target: string;
  text: string;
}[];

export type HintDef = (typeof HINTS)[number];
export type HintTrigger = HintDef['on'];

/** `lowGold` gold under which the lowGold hint's clock runs, `lowGoldS` game seconds it must stay there, `showS` s a
 *  callout stays before it dismisses itself. */
export const HINT_TUNE = { lowGold: 40, lowGoldS: 20, showS: 14 } as const;
