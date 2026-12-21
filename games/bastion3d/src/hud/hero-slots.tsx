// The hero's independent upgrade buttons and four two-way talent slots.
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { skillPoints, talentCheck } from '../heroes/hero-skills.ts';
import { t, tr } from '../i18n/t.ts';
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
  const name = SKILL[skill].name;
  const title = G.hero.skills[skill] ? t`升级${name}` : t`学习${name}`;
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
          foot: t`消耗 1 点技能点，当前有 ${skillPoints()} 点`,
        },
      }))}
    >
      +
    </Act>
  );
}

/** The two choices share one panel. No timeouts or hidden choice buttons while a tier is locked or chosen. */
function TalentPicker({ tier, pick }: { tier: number; pick?: number }): JSX.Element {
  const def = heroKindDef();
  const { at, picks } = def.talents[tier];
  const choose = (i: number): void => {
    if (talentCheck(tier, i)) return;
    if (pick !== i) {
      pendingTalent.value = { tier, pick: i };
      return;
    }
    pendingTalent.value = null;
    pickTalent(tier, i);
    refresh();
  };
  return (
    <div class="talent-picker" style={{ '--tier': tier }}>
      <div class="frame">
        <strong>{t`${at} 级天赋`}</strong>
        {picks.map((t, i) => (
          <Act
            key={t.name}
            act="talent"
            data-talent={`${tier}-${i}`}
            aria-pressed={pressed(pick === i)}
            onClick={() => choose(i)}
          >
            <Icon name={`talent:${t.name as TalentName}`} />
            <b>{tr(t.name)}</b>
            <span>{talentTip(t, def.aura)}</span>
          </Act>
        ))}
        <small>
          {pick === undefined ? t`二选一，选定后不可更改` : t`再点「${tr(picks[pick].name)}」确认，Esc 取消`}
        </small>
      </div>
    </div>
  );
}

const OPEN_DELAY_MS = 110;
const CLOSE_DELAY_MS = 250;

function AvailableTalent({ tier, at }: { tier: number; at: number }): JSX.Element {
  const timer = useRef<number | undefined>(undefined);
  const pending = pendingTalent.value;
  const open = pending?.tier === tier;
  const close = (): void => {
    if (pendingTalent.peek()?.tier === tier) pendingTalent.value = null;
  };
  const show = (): void => {
    clearTimeout(timer.current);
    hideTip();
    if (pendingTalent.peek()?.tier !== tier) pendingTalent.value = { tier };
  };
  // Ignore a quick pass over the bottom row on the way to a skill. A click opens immediately.
  const enter = (): void => {
    clearTimeout(timer.current);
    if (open) return;
    timer.current = window.setTimeout(show, OPEN_DELAY_MS);
  };
  useLayoutEffect(
    () => () => {
      clearTimeout(timer.current);
      close();
    },
    [tier],
  );
  return (
    <div
      class="talent-slot"
      data-tier={tier}
      data-state="open"
      onPointerEnter={enter}
      onPointerLeave={() => {
        clearTimeout(timer.current);
        if (open) timer.current = window.setTimeout(close, CLOSE_DELAY_MS);
      }}
    >
      <Act act="talentOpen" aria-label={t`选择 ${at} 级天赋`} aria-expanded={pressed(open)} onClick={show}>
        <svg viewBox="0 0 40 40" aria-hidden="true" class="talent-plus">
          <path fill="var(--trim)" stroke="var(--accent-lt)" d="M15 3H25V15H37V25H25V37H15V25H3V15H15Z" />
          <path fill="var(--accent-lt)" d="M15 3H25L22 6H18V18H6L3 15H15ZM25 15H37L34 18H22ZM15 25L18 22V34L15 37Z" />
          <path
            fill="var(--btn-b)"
            opacity=".55"
            d="M25 3V15L22 18V6ZM37 15V25H25V37H15L18 34H22V22H34V18ZM3 25L6 22H18L15 25Z"
          />
        </svg>
        <b>{t`${at} 级`}</b>
      </Act>
      {open && <TalentPicker tier={tier} pick={pending.pick} />}
    </div>
  );
}

export function TalentSlot({ tier }: { tier: number }): JSX.Element {
  const def = heroKindDef();
  const { at, picks } = def.talents[tier];
  const chosen = picks[G.hero.talents[tier]];
  if (!chosen && !talentCheck(tier, 0)) return <AvailableTalent tier={tier} at={at} />;
  const tip = chosen
    ? tipOf(t`${at} 级天赋 · ${tr(chosen.name)}`, undefined, () => [talentTip(chosen, def.aura), t`已选择`])
    : tipOf(t`英雄 ${at} 级解锁`, undefined, () => picks.map((t) => `${tr(t.name)} · ${talentTip(t, def.aura)}`));
  return (
    <div class="talent-slot" data-tier={tier} data-state={chosen ? 'chosen' : 'locked'}>
      <Act
        act="talentInfo"
        aria-label={chosen ? tr(chosen.name) : t`${at} 级解锁`}
        aria-disabled="true"
        onClick={() => {}}
        {...tipHandlers(tip)}
      >
        {chosen ? (
          <Icon name={`talent:${chosen.name as TalentName}`} />
        ) : (
          <svg viewBox="0 0 32 32" aria-hidden="true" class="talent-lock">
            <path d="M9 15V10A7 7 0 0 1 23 10V15" fill="none" stroke="currentColor" stroke-width="3" />
            <path fill="currentColor" fill-rule="evenodd" d="M5 13H27V29H5ZM15 22V25H17V22A2.5 2.5 0 1 0 15 22Z" />
          </svg>
        )}
        <b>{chosen ? tr(chosen.name) : t`${at} 级`}</b>
      </Act>
    </div>
  );
}
