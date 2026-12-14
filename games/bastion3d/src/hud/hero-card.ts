// The hero's command card buttons: cast buttons and the learn-page opener, and the learn page (skills, talents, forge).

import { REROLL, SALVAGE, UPGRADE } from '../data/forge.ts';
import { SOULBOX } from '../data/growth.ts';
import { QUALITY } from '../data/quality.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { craftCheck } from '../gear/artifact.ts';
import { heroUnit, tradeCheck } from '../heroes/hero.ts';
import { castCheck, learnCheck, skillPoints, talentCheck } from '../heroes/hero-skills.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { reasonText, why } from '../sim/reason.ts';
import type { CardCmd } from './card-cmd.ts';
import { pctOf } from './format.ts';
import { artText, devourRule, matCostText, matsText, stonesText } from './gear-text.ts';
import {
  castSkill,
  craftArtifact,
  devourAtAltar,
  learnSkill,
  pickForge,
  pickTalent,
  selHero,
  toggleAutocast,
  toggleLearnMenu,
} from './hero-actions.ts';
import { hotkey, skillHotkey } from './hotkeys.ts';
import { artIcon } from './icons/carried.ts';
import type { IconName } from './icons/icon.tsx';
import type { TalentName } from './icons/skills.ts';
import { skillLive } from './skill-live.ts';
import { autoTip, skillTip, talentTip } from './skill-text.ts';
import { aim, type ForgeAct, forgeMode } from './state.ts';

/** Cast button of active skill k: lit while aimed, ringed while autocast is on, greyed while it can't be cast (the tip
 *  says why); right click flips autocast. */
function castCmd(k: SkillKey): CardCmd {
  const lv = G.hero.skills[k];
  const h = selHero();
  const block = h ? castCheck(k, h.x, h.z) : '';
  const cd = G.hero.cd[k];
  const name = cd > 0 ? `${SKILL[k].name} ${Math.ceil(cd)}秒` : SKILL[k].name;
  const key = skillHotkey(heroKindDef().skills.indexOf(k));
  const auto = G.hero.auto[k];
  const autoLine = `自动施放（右键 / Shift+${key || '技能键'}）：${auto ? '开' : '关'}，${autoTip(k)}`;
  const live = skillLive(k);
  const blockLine = block ? `。${reasonText(block)}` : '';
  const tip = `${SKILL[k].name} ${lv} 级：${skillTip(k)}。${live ? `${live}。` : ''}${autoLine}${blockLine}`;
  const run = (): void => castSkill(k);
  return {
    act: 'cast',
    icon: k,
    name,
    key,
    tip,
    run,
    on: aim.value === k,
    alt: () => toggleAutocast(k),
    auto,
    disabled: !!block,
    data: { 'data-skill': k },
  };
}

/** The hero's extra buttons for the order page: [learn page opener, pierce, flare, dawn]. */
export function heroCmds(): [CardCmd, ...CardCmd[]] {
  const n = skillPoints();
  const learn: CardCmd = {
    act: 'learnMenu',
    icon: 'learn',
    name: n > 0 ? `学习 +${n}` : '技能',
    key: hotkey('learnMenu'),
    tip: `学习技能（剩余 ${n} 点），选择天赋`,
    run: toggleLearnMenu,
    on: n > 0,
  };
  const active = heroKindDef().skills.filter((k) => SKILL[k].use !== 'passive' && G.hero.skills[k] > 0);
  return [learn, ...active.map(castCmd)];
}

function learnCmd(k: SkillKey): CardCmd {
  const lv = G.hero.skills[k];
  const block = learnCheck(k);
  const max = SKILL[k].learnAt.length;
  return {
    act: 'learn',
    icon: k,
    // two characters fit beside the level on a card button; the tip has the full name
    name: `${SKILL[k].name.slice(0, 2)} ${lv}/${max}`,
    key: skillHotkey(heroKindDef().skills.indexOf(k)),
    tip: `${SKILL[k].name}：${skillTip(k)}${block ? `。${reasonText(block)}` : ''}`,
    run: () => learnSkill(k),
    disabled: !!block,
    data: { 'data-skill': k },
  };
}

/** The talent tier to show: the first one open and not picked, else the next one locked (null when all picked). */
function talentTier(): number {
  const open = heroKindDef().talents.findIndex((t, i) => G.hero.talents[i] < 0 && G.hero.level >= t.at);
  return open >= 0 ? open : G.hero.talents.indexOf(-1);
}

function talentCmds(): (CardCmd | null)[] {
  const tier = talentTier();
  if (tier < 0) return [null, null];
  const T = heroKindDef().talents[tier];
  return T.picks.map((t, pick): CardCmd => {
    const block = talentCheck(tier, pick);
    const tip = `${T.at} 级天赋（二选一）：${talentTip(t, heroKindDef().aura)}${block ? `。${reasonText(block)}` : ''}`;
    const data = { 'data-talent': `${tier}-${pick}` };
    return {
      act: 'talent',
      icon: `talent:${t.name as TalentName}`,
      name: t.name,
      key: '',
      tip,
      run: () => pickTalent(tier, pick),
      disabled: !!block,
      data,
    };
  });
}

/** The learn page: the five skills and the socket button, the current talent pair, then the forge row. */
export function learnCmds(): (CardCmd | null)[] {
  const f = forgeCmds();
  return [...heroKindDef().skills.map(learnCmd), f.socket, ...talentCmds(), f.salvage, f.gearUp, f.reroll];
}

/** Forge actions at a shop (the learn page); the soul box's devour is at the altar. */
type ShopForge = Exclude<ForgeAct, '' | 'devour'>;

const FORGE = {
  salvage: { icon: 'demolish', name: '分解' },
  gearUp: { icon: 'upgrade', name: '强化' },
  reroll: { icon: 'reroll', name: '重铸' },
  socket: { icon: 'socket', name: '镶嵌' },
} as const satisfies Record<ShopForge, { icon: IconName; name: string }>;
const forgeTip = (): Record<ShopForge, string> => ({
  salvage: `把装备分解成材料：${SALVAGE.map((c, q) => `${QUALITY[q].grade} ${matCostText(c)}`).join('，')}`,
  gearUp: `主词条每级 +${pctOf(UPGRADE.step)}，最高 +${UPGRADE.max}（100% 成功）`,
  reroll: `花 ${matCostText(REROLL.cost)} 随机重掷一条非主词条`,
  socket: `点击有孔的装备轮换镶嵌的魂石（同类魂石不叠加）。魂石：${stonesText()}`,
});

/** Forge buttons of the learn page: pick an action, then click a gear slot (near a shop). */
function forgeCmds(): Record<ShopForge, CardCmd> {
  const block = selHero() ? tradeCheck() : why('noHero');
  const tips = forgeTip();
  const cmd = (k: ShopForge): CardCmd => ({
    act: 'forge',
    icon: FORGE[k].icon,
    name: FORGE[k].name,
    key: '',
    tip: `${tips[k]}。选好后逐件点击物品栏里的装备，右键或 Esc 退出。${block ? reasonText(block) : `材料：${matsText()}`}`,
    run: () => pickForge(k),
    on: forgeMode.value === k,
    disabled: !!block,
    data: { 'data-forge': k },
  });
  return { salvage: cmd('salvage'), gearUp: cmd('gearUp'), reroll: cmd('reroll'), socket: cmd('socket') };
}

/** The altar's craft button: the hero's artifact, greyed while it can't be made (the tip says why); null for a hero
 *  kind without one. */
export function craftCmd(): CardCmd | null {
  const block = craftCheck();
  const M = heroKindDef().artifact;
  const icon = artIcon(G.hero.kind);
  if (!M || !icon) return null;
  const refusal = block ? `。${reasonText(block)}` : '';
  return {
    act: 'craft',
    icon,
    name: M.name.slice(0, 2),
    key: '',
    tip: `合成${M.name}（${M.essence} 传奇精华 + ${M.gold} 金，英雄 ${M.heroLv} 级）：${artText()}${refusal}`,
    run: craftArtifact,
    disabled: !!block,
    data: { 'data-craft': '' },
  };
}

/** The altar's devour button: pick it, then click the gear to feed to the soul box carried. */
export function devourCmd(): CardCmd {
  const box = G.hero.items.find((it) => typeof it === 'object' && it?.ate !== undefined);
  const block = !heroUnit() ? why('noHero') : box ? '' : why('noSoulBox', SOULBOX.name);
  return {
    act: 'forge',
    icon: 'special:box',
    name: '吞噬',
    key: '',
    tip: `${devourRule()}。点它会选中英雄，再点击物品栏里的装备，右键或 Esc 退出${block ? `。${reasonText(block)}` : ''}`,
    run: devourAtAltar,
    on: forgeMode.value === 'devour',
    disabled: !!block,
    data: { 'data-forge': 'devour' },
  };
}
