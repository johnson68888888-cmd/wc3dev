// Hero skill slots with independent upgrades, and the altar commands.

import { heroPilot } from '../ai/control-state.ts';
import { SOULBOX } from '../data/growth.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { craftCheck } from '../gear/artifact.ts';
import { heroUnit } from '../heroes/hero.ts';
import { castCheck, cdOf, learnCheck } from '../heroes/hero-skills.ts';
import { t } from '../i18n/t.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { reasonKey, reasonText, why } from '../sim/reason.ts';
import type { CardCmd, CardPage } from './card-cmd.ts';
import { artText, devourRule } from './gear-text.ts';
import { castSkill, craftArtifact, devourAtAltar, selHero, toggleAutocast } from './hero-actions.ts';
import { skillHotkey } from './hotkeys.ts';
import { artIcon } from './icons/carried.ts';
import { skillLive } from './skill-live.ts';
import { autoTip } from './skill-text.ts';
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
  const autoLine = t`自动施放（右键 / Shift+${key || t`技能键`}）：${pilot ? t`托管中` : auto ? t`开` : t`关`}，${autoTip(k)}`;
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
  const how = 'ult' in d ? t`自动领悟` : t`可用 1 点技能点学习`;
  return {
    act: locked ? 'locked' : 'passive',
    icon: k,
    name: d.name,
    key: skillHotkey(i),
    detail: skillLive(k),
    rank: rank(k),
    disabled: locked,
    state: locked ? 'locked' : undefined,
    unlock: locked && 'ult' in d ? d.learnAt[0] : undefined,
    need: locked ? t`英雄 ${d.learnAt[0]} 级${how}` : undefined,
    run: () => {},
    data: { 'data-skill': k },
  };
}

/** After patrol, reserve two slots beside the ultimate. Skills keep their hotkeys regardless of grid order. */
export function heroCmds(): CardPage {
  const def = heroKindDef();
  const skills = def.skills.map((key, i) => {
    const c = skillSlot(key, i);
    if (!learnCheck(key)) c.upgrade = key;
    return c;
  });
  return [
    skills[def.skills.indexOf(def.ult)],
    null,
    null,
    ...skills.filter((c) => c.icon !== def.ult),
    ...def.talents.map((_, tier) => ({ tier })),
  ];
}

/** The altar's craft button: the hero's artifact, greyed while it can't be made (the tip says why); null for a hero
 *  kind without one. */
export function craftCmd(): CardCmd | null {
  const block = craftCheck();
  const M = heroKindDef().artifact;
  const icon = artIcon(G.hero.kind);
  if (!M || !icon) return null;
  const refusal = block ? t`。${reasonText(block)}` : '';
  return {
    act: 'craft',
    icon,
    name: M.name,
    key: '',
    tip: t`合成${M.name}（${M.essence} 升品石 + ${M.gold} 金，英雄 ${M.heroLv} 级）：${artText()}${refusal}`,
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
    name: t`吞噬`,
    key: '',
    tip: t`${devourRule()}。点它会选中英雄，再点击物品栏里的装备，右键或 Esc 退出${block ? t`。${reasonText(block)}` : ''}`,
    run: devourAtAltar,
    on: forgeMode.value === 'devour',
    disabled: !!block,
    data: { 'data-forge': 'devour' },
  };
}
