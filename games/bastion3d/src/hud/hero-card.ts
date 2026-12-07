// The hero's command card buttons: cast buttons and the learn-page opener, and the learn page (skills, talents).
import { SKILL, SKILL_KEYS, type SkillKey, TALENTS } from '../data/skills.ts';
import { G } from '../game-state.ts';
import { castCheck, learnCheck, skillPoints, talentCheck } from '../hero-skills.ts';
import type { CardCmd } from './card-cmd.ts';
import { castSkill, learnSkill, pickTalent, selHero, toggleLearnMenu } from './hero-actions.ts';
import { hotkey, skillHotkey } from './hotkeys.ts';
import { skillTip, talentTip } from './skill-text.ts';
import { aim } from './state.ts';

/** Cast button of active skill k: lit while aimed, greyed while it can't be cast (the tip says why). */
function castCmd(k: SkillKey): CardCmd {
  const lv = G.hero.skills[k];
  const h = selHero();
  const why = h ? castCheck(k, h.x, h.z) : '';
  const cd = G.hero.cd[k];
  const name = cd > 0 ? `${SKILL[k].name} ${Math.ceil(cd)}秒` : SKILL[k].name;
  const tip = `${SKILL[k].name} ${lv} 级：${skillTip(k)}${why ? `。${why}` : ''}`;
  const key = skillHotkey(SKILL_KEYS.indexOf(k));
  const run = (): void => castSkill(k);
  return { act: 'cast', icon: k, name, key, tip, run, on: aim.value === k, disabled: !!why, data: { 'data-skill': k } };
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
  const active = SKILL_KEYS.filter((k) => SKILL[k].use !== 'passive' && G.hero.skills[k] > 0);
  return [learn, ...active.map(castCmd)];
}

function learnCmd(k: SkillKey): CardCmd {
  const lv = G.hero.skills[k];
  const why = learnCheck(k);
  const max = SKILL[k].learnAt.length;
  return {
    act: 'learn',
    icon: k,
    // two characters fit beside the level on a card button; the tip has the full name
    name: `${SKILL[k].name.slice(0, 2)} ${lv}/${max}`,
    key: skillHotkey(SKILL_KEYS.indexOf(k)),
    tip: `${SKILL[k].name}：${skillTip(k)}${why ? `。${why}` : ''}`,
    run: () => learnSkill(k),
    disabled: !!why,
    data: { 'data-skill': k },
  };
}

/** The talent tier to show: the first one open and not picked, else the next one locked (null when all picked). */
function talentTier(): number {
  const open = TALENTS.findIndex((t, i) => G.hero.talents[i] < 0 && G.hero.level >= t.at);
  return open >= 0 ? open : G.hero.talents.indexOf(-1);
}

function talentCmds(): (CardCmd | null)[] {
  const tier = talentTier();
  if (tier < 0) return [null, null];
  return TALENTS[tier].picks.map((t, pick): CardCmd => {
    const why = talentCheck(tier, pick);
    const tip = `${TALENTS[tier].at} 级天赋（二选一）：${talentTip(t)}${why ? `。${why}` : ''}`;
    const data = { 'data-talent': `${tier}-${pick}` };
    return {
      act: 'talent',
      icon: 'talent',
      name: t.name,
      key: '',
      tip,
      run: () => pickTalent(tier, pick),
      disabled: !!why,
      data,
    };
  });
}

/** The learn page: the five skills, then the current talent pair. */
export function learnCmds(): (CardCmd | null)[] {
  return [...SKILL_KEYS.map(learnCmd), null, ...talentCmds()];
}
