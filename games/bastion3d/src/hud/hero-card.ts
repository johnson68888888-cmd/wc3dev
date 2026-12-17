// The hero's command card buttons: cast buttons and the learn-page opener, and the learn page (skills, talents).

import { heroPilot } from '../ai/control-state.ts';
import { SOULBOX } from '../data/growth.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { craftCheck } from '../gear/artifact.ts';
import { heroUnit } from '../heroes/hero.ts';
import { castCheck, cdOf, learnCheck, skillPoints, talentCheck } from '../heroes/hero-skills.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { reasonKey, reasonText, why } from '../sim/reason.ts';
import type { CardCmd } from './card-cmd.ts';
import { artText, devourRule } from './gear-text.ts';
import {
  castSkill,
  craftArtifact,
  devourAtAltar,
  learnSkill,
  pickTalent,
  selHero,
  toggleAutocast,
  toggleLearnMenu,
} from './hero-actions.ts';
import { hotkey, skillHotkey } from './hotkeys.ts';
import { artIcon } from './icons/carried.ts';
import type { TalentName } from './icons/skills.ts';
import { skillLive } from './skill-live.ts';
import { autoTip, talentTip } from './skill-text.ts';
import { aim, forgeMode } from './state.ts';

/** The look of a cast button refused for `block`: swept while its cooldown runs, blue while short of mana, else greyed
 *  (a bladestorm spin also reads skillCd but has no cooldown to sweep). */
function castState(block: string, cd: number): CardCmd['state'] {
  const key = reasonKey(block);
  if (key === 'skillCd' && cd > 0) return 'cd';
  return key === 'noMana' ? 'mana' : undefined;
}

/** Cast button of active skill k: lit while aimed, ringed while autocast is on, swept while cooling down (never seconds
 *  in the name, which would push it out of the button), greyed while it can't be cast for another reason (the tip says
 *  why); right click flips autocast. */
function castCmd(k: SkillKey): CardCmd {
  const lv = G.hero.skills[k];
  const h = selHero();
  const block = h ? castCheck(k, h.x, h.z) : '';
  const cd = G.hero.cd[k];
  const key = skillHotkey(heroKindDef().skills.indexOf(k));
  const pilot = h?.ai && heroPilot().on;
  const auto = pilot || G.hero.auto[k];
  const autoLine = `自动施放（右键 / Shift+${key || '技能键'}）：${pilot ? '托管中' : auto ? '开' : '关'}，${autoTip(k)}`;
  const run = (): void => castSkill(k);
  return {
    act: 'cast',
    icon: k,
    name: SKILL[k].name,
    key,
    rank: rank(k),
    detail: { ...skillLive(k), foot: autoLine },
    need: block ? reasonText(block) : undefined,
    run,
    sweep: cd > 0 ? { left: cd, total: Math.max(cd, cdOf(k, lv)) } : undefined,
    state: castState(block, cd),
    on: aim.value === k,
    alt: () => toggleAutocast(k),
    auto,
    disabled: !!block,
    data: { 'data-skill': k },
  };
}

function rank(k: SkillKey): NonNullable<CardCmd['rank']> {
  return { level: G.hero.skills[k], max: SKILL[k].learnAt.length };
}

function skillSlot(k: SkillKey, i: number): CardCmd {
  const locked = !G.hero.skills[k];
  const d = SKILL[k];
  if (!locked && d.use !== 'passive') return castCmd(k);
  const how = 'ult' in d ? '自动领悟' : '可用 1 点技能点学习';
  return {
    act: locked ? 'locked' : 'passive',
    icon: k,
    name: d.name,
    key: skillHotkey(i),
    detail: skillLive(k),
    rank: rank(k),
    disabled: locked,
    state: locked ? 'locked' : undefined,
    need: locked ? `英雄 ${d.learnAt[0]} 级${how}` : undefined,
    run: () => {},
    data: { 'data-skill': k },
  };
}

/** The learn opener and five slots in hotkey order, including unlearned skills. */
export function heroCmds(): [CardCmd, ...CardCmd[]] {
  const n = skillPoints();
  const learn: CardCmd = {
    act: 'learnMenu',
    icon: 'learn',
    name: '学习技能',
    key: hotkey('learnMenu'),
    tip: `学习技能（剩余 ${n} 点），选择天赋`,
    run: toggleLearnMenu,
    points: n,
  };
  return [learn, ...heroKindDef().skills.map(skillSlot)];
}

function learnCmd(k: SkillKey): CardCmd {
  const block = learnCheck(k);
  return {
    act: 'learn',
    icon: k,
    name: SKILL[k].name,
    rank: rank(k),
    key: skillHotkey(heroKindDef().skills.indexOf(k)),
    detail: skillLive(k),
    need: block ? reasonText(block) : undefined,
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

/** The learn page: the five skills, the current talent pair (the forge is the toolbar over the inventory,
 *  forge-bar.tsx). */
export function learnCmds(): (CardCmd | null)[] {
  return [...heroKindDef().skills.map(learnCmd), null, ...talentCmds()];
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
    name: M.name,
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
