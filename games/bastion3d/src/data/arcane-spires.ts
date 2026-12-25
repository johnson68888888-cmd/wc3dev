// The seven towers of the arcane court in the player's hands: what each costs and what must be held to raise it. Their
// spells, reach and size are arcane-lab.ts's own. They need no current; a spring joins those on its ground.
import { t } from '../i18n/t.ts';
import { SENTENCE, SPIRE, SPIRE_DOME, type SpireId } from './arcane-lab.ts';
import type { AtkType } from './damage.ts';
import type { SpireRight } from './def-shape.ts';

interface Price {
  name: string;
  w: number;
  h: number;
  hp: number;
  gold: number;
  wood: number;
  bt: number;
  note: string;
}
/** Seconds a tower stands still after its spell before it counts to the next. */
export const SPIRE_AFTER = 1.3;
function spire(id: SpireId, splash: number, price: Price, right: Omit<SpireRight, 'id'> = {}) {
  const { range, dmg, every, windup } = SPIRE[id];
  const arms = dmg && {
    range,
    dmg,
    atkType: 'magic' as AtkType,
    rate: Math.round((every + windup + SPIRE_AFTER) * 10) / 10,
    splash,
  };
  return { ...price, armor: 3, terr: 10, sight: Math.max(18, range), ...arms, spire: { id, ...right } };
}
export const SPIRE_TABLE = {
  'arcane-well': spire('T01', 0, {
    ...{ name: t`魔力源泉`, w: 5, h: 3, hp: 1800, gold: 240, wood: 120, bt: 14 },
    note: t`${SPIRE.T01.range} 米内的奥术塔互相接力：寒霜留下霜印，雷与火击中霜印时再炸一次。`,
  }),
  'frost-obelisk': spire('T04', 8, {
    ...{ name: t`极寒尖塔`, w: 4, h: 7.7, hp: 2200, gold: 480, wood: 200, bt: 20 },
    note: t`冰陨砸进敌群，减速并留下霜印。`,
  }),
  'storm-obelisk': spire('T03', 6, {
    ...{ name: t`连锁雷霆塔`, w: 5, h: 7.5, hp: 2200, gold: 500, wood: 200, bt: 20 },
    note: t`闪电连跳多个敌人，再引一道天雷。`,
  }),
  'ember-obelisk': spire('T02', 3.6, {
    ...{ name: t`烈焰焚烧塔`, w: 5, h: 6.4, hp: 2200, gold: 560, wood: 240, bt: 22 },
    note: t`火河横扫敌群，留下一片火海。`,
  }),
  'arcane-lance': spire('T05', 4, {
    ...{ name: t`奥术歼灭塔`, w: 6, h: 4.5, hp: 2600, gold: 860, wood: 360, bt: 28 },
    note: t`光束横扫犁开地面，随后整条沟一起炸开。`,
  }),
  'arcane-barrier': spire(
    'T06',
    0,
    {
      ...{ name: t`魔法屏障塔`, w: 5, h: 4.4, hp: 2600, gold: 560, wood: 260, bt: 26 },
      note: t`${SPIRE_DOME.r} 米内的友军和建筑少受六成伤害。吸收 ${SPIRE_DOME.bears} 点后碎裂，震飞周围敌人，${SPIRE_DOME.back} 秒后重生。`,
    },
    { cap: 2 },
  ),
  'doom-obelisk': spire(
    'T07',
    10,
    {
      ...{ name: t`禁咒高塔`, w: 8, h: 8.9, hp: 5200, gold: 1400, wood: 550, bt: 45 },
      note: t`群星逐颗坠落，最后落下主星。约 ${SENTENCE.alone} 秒蓄满一次，泉域内每次接力都会加快。`,
    },
    { master: true, cap: 1 },
  ),
} as const;
export type SpireKey = keyof typeof SPIRE_TABLE;
export const SPIRE_KEYS = Object.keys(SPIRE_TABLE) as SpireKey[];
