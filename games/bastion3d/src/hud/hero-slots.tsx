// The hero's independent upgrade buttons and four two-way talent slots.
import type { JSX } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { skillPoints, talentCheck } from '../heroes/hero-skills.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { learnSkill, pickTalent } from './hero-actions.ts';
import { hotkey, skillHotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import type { TalentName } from './icons/skills.ts';
import { Act } from './parts.tsx';
import { upgradeDetail } from './skill-live.ts';
import { talentTip } from './skill-text.ts';
import { pendingTalent, pressed, refresh } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

export function Upgrade({ skill }: { skill: SkillKey }): JSX.Element {
  const title = `${G.hero.skills[skill] ? '升级' : '学习'}${SKILL[skill].name}`;
  return (
    <Act
      act="learn"
      aria-label={title}
      data-upgrade={skill}
      onClick={() => {
        hideTip();
        pendingTalent.value = null;
        learnSkill(skill);
        refresh();
      }}
      {...tipHandlers(() => ({
        rich: {
          title,
          hotkey: `${hotkey('learnMenu')} + ${skillHotkey(heroKindDef().skills.indexOf(skill))}`,
          ...upgradeDetail(skill),
          foot: `消耗 1 点技能点，当前有 ${skillPoints()} 点`,
        },
      }))}
    >
      +
    </Act>
  );
}

type TierState = 'chosen' | 'locked' | 'open';
function TalentChoice({ tier, pick, state }: { tier: number; pick: number; state: TierState }): JSX.Element {
  const def = heroKindDef();
  const row = def.talents[tier];
  const t = row.picks[pick];
  const id = `${tier}-${pick}`;
  const armed = pendingTalent.value === id;
  const disabled = state !== 'open';
  const hint =
    state === 'chosen'
      ? '已选择'
      : disabled
        ? `英雄 ${row.at} 级解锁`
        : armed
          ? '再点一次确认，Esc 取消'
          : '二选一，确认后不能更换';
  const choose = (): void => {
    if (disabled) return;
    hideTip();
    pendingTalent.value = armed ? null : id;
    if (armed) pickTalent(tier, pick);
    refresh();
  };
  return (
    <Act
      act="talent"
      data-talent={id}
      aria-label={t.name}
      aria-pressed={pressed(armed)}
      aria-disabled={pressed(disabled)}
      onClick={choose}
      {...tipHandlers(tipOf(`${row.at} 级天赋 · ${t.name}`, undefined, () => [talentTip(t, def.aura), hint]))}
    >
      <Icon name={`talent:${t.name as TalentName}`} />
      <span>{armed ? '确认' : t.name}</span>
    </Act>
  );
}

export function TalentSlot({ tier }: { tier: number }): JSX.Element {
  const { at } = heroKindDef().talents[tier];
  const pick = G.hero.talents[tier];
  // Drop a pending confirmation on deselection or when the deputy chooses this tier.
  useLayoutEffect(
    () => () => {
      if (pendingTalent.peek()?.startsWith(`${tier}-`)) pendingTalent.value = null;
    },
    [tier, pick],
  );
  const state = pick >= 0 ? 'chosen' : talentCheck(tier, 0) ? 'locked' : 'open';
  return (
    <div class="talent-slot" data-tier={tier} data-state={state}>
      {(pick >= 0 ? [pick] : [0, 1]).map((i) => (
        <TalentChoice key={i} tier={tier} pick={i} state={state} />
      ))}
      <b>{at} 级</b>
    </div>
  );
}
