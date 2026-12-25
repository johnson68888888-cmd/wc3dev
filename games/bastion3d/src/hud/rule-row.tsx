// One world rule as an option row: its name, explanation and choices (used by the rules page and the play page).
import type { JSX } from 'preact';
import { HELL } from '../data/game.ts';
import { DEFAULT_RULES, type GameRules, RULE_OPTIONS, type RuleKey, type RuleOption } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { OptionRow } from './option-row.tsx';
import { difficulty, rulesChoice, setRulesChoice } from './state.ts';

const RULE_TEXT: Readonly<Record<RuleKey, readonly [label: string, tip: string]>> = {
  waves: [t`总波次数`, t`设置本局总尸潮波数，最后一波触发全图总攻与尸王降临`],
  firstWave: [t`开局备战`, t`第一波尸潮到来前的准备时间`],
  waveGap: [t`波次间隔`, t`两波尸潮开始时间的间隔`],
  nightLen: [t`黑夜时长`, t`来袭后到天亮的时间倍率，夜间僵尸更强、视野缩小`],
  woodPerTree: [t`单树含木`, t`每棵树可开采木材量；选「无限」则森林永不枯竭`],
  startGold: [t`初始金币`, t`开局指挥中心自带的启动金币数量`],
  startWood: [t`初始木材`, t`开局指挥中心自带的启动木材数量`],
  incomeMul: [t`产出倍率`, t`民居税收、指挥中心与伐木场的每轮产出倍率`],
  terrMul: [t`领土扩充`, t`各建筑提供的可建造领土半径倍率；选「全图」可随时随地自由建造`],
  buildSpeed: [t`建造速度`, t`建筑施工进度与兵营 / 祭坛训练速度倍率`],
  fireSpread: [t`火势蔓延`, t`森林野火与建筑引燃蔓延速度；选「关闭」后火焰不再烧毁森林或引燃周围木质建筑`],
  allies: [t`盟友`, t`盟友独立建城、募兵并驰援，共享视野。双方指挥中心都失守才会战败。`],
  startRangers: [t`开局士兵`, t`开局指挥中心旁自带的游侠守军人数（2～8 名）`],
  campMul: [t`野怪营地`, t`全图野外精英营地数量倍率；刷装与探索党推荐 1.5×～2×`],
  heroXpMul: [t`英雄经验`, t`英雄击杀僵尸获取经验值的倍率，更快解锁高级技能与天赋`],
  zombieHp: [t`僵尸血量`, t`全体僵尸与尸王的生命值倍率（叠加在难度与试炼之上）`],
  lootRate: [t`装备掉率`, t`野怪营地、精英与尸潮掉落装备的概率与额外件数倍率`],
  horde: [t`尸潮意志`, t`随难度启用完整尸潮经济、科技与生产，也可以手动指定。`],
};

export function RuleRow({ k }: { k: RuleKey }): JSX.Element {
  const now = rulesChoice.value[k];
  const fixed = k === 'waves' && difficulty.value === HELL.v;
  const opts = RULE_OPTIONS[k] as readonly RuleOption<GameRules[RuleKey]>[];
  const [label, tip] = RULE_TEXT[k];
  return (
    <OptionRow
      label={label}
      tip={fixed ? t`地狱固定 12 波。摧毁主巢会立即引发决战。` : tip}
      attr="rule"
      items={opts.map((o) => ({ key: `${k}:${String(o.v)}`, name: o.label, on: now === o.v }))}
      def={fixed ? undefined : opts.find((o) => o.v === DEFAULT_RULES[k])?.label}
      changed={!fixed && now !== DEFAULT_RULES[k]}
      why={
        fixed
          ? {
              need: t`地狱难度固定 12 波`,
              lines: [t`第 9 波尸王，第 12 波哀恸天父`, t`拆毁主巢，双首领和剩余尸潮立即出战`],
            }
          : undefined
      }
      onPick={(i) => setRulesChoice({ ...rulesChoice.value, [k]: opts[i].v })}
    />
  );
}
