// The one selection panel for heroes, soldiers, zombies and buildings (docs/rules/ui-style.md): portrait with the
// level badge (a click moves the camera to the unit) and its power under it | name, bars, attributes and the status row
// | 攻击 and 护甲 over a small stat table | slots.
import type { ComponentChildren, JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { ControlBadge, ControlButton } from './control-ui.tsx';
import { Icon, type IconName } from './icons/icon.tsx';
import { PortraitImage } from './portrait-image.tsx';
import type { TipRow } from './stat-tip.ts';
import { type TipContent, tipHandlers, tipOf } from './tooltip.tsx';

/** One big combat row (攻击 / 护甲): the type icon, its hover note, the number (or a short word) and a green delta. */
export interface BigStat {
  icon: IconName;
  label: string;
  value: string;
  delta?: string;
  /** the delta hurts (red) */
  bad?: boolean;
  tip: string;
  lines: () => readonly string[];
  /** where the number comes from (hover rows) */
  rows?: () => readonly TipRow[];
}

/** One cell of the stat table: label, value, an optional green delta and an optional hover note. */
export interface StatRow {
  id?: number;
  label: string;
  value: string;
  delta?: string;
  bad?: boolean;
  tip?: () => readonly string[];
  rows?: () => readonly TipRow[];
}

/** The hover tip of a stat: its note lines, then where the number comes from. */
const statTip = (title: string, lines?: () => readonly string[], rows?: () => readonly TipRow[]) => (): TipContent => ({
  rich: { title, lines: lines?.() ?? [], rows: rows?.() },
});

function Big({ s }: { s: BigStat }): JSX.Element {
  return (
    <div class="big" {...tipHandlers(statTip(s.tip, s.lines, s.rows))}>
      <span class="sock">
        <Icon name={s.icon} />
      </span>
      <span class="lab">{s.label}</span>
      <b class={/\d/.test(s.value) ? 'num' : 'word'}>{s.value}</b>
      {s.delta && <em class={s.bad ? 'num bad' : 'num'}>{s.delta}</em>}
    </div>
  );
}

/** Secondary stats as a two-column table of label / value pairs. */
export function StatTable({ rows }: { rows: readonly StatRow[] }): JSX.Element {
  return (
    <dl class="stab">
      {rows.map((r) => (
        <div
          key={r.id ?? r.label}
          class="sr"
          {...(r.tip || r.rows ? tipHandlers(statTip(r.label, r.tip, r.rows)) : {})}
        >
          <dt>{r.label}</dt>
          <dd class="num">
            {r.value}
            {r.delta && <em class={r.bad ? 'bad' : undefined}>{r.delta}</em>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** 攻击 and 护甲 (either may be missing) over the stat table: the panel's combat column. */
export function CombatCol(p: { atk?: BigStat; arm?: BigStat; rows: readonly StatRow[] }): JSX.Element {
  return (
    <div class="stats">
      {p.atk && <Big s={p.atk} />}
      {p.arm && <Big s={p.arm} />}
      <StatTable rows={p.rows} />
    </div>
  );
}

export interface SelCardProps {
  icon: IconName;
  model?: string;
  foe?: boolean;
  managed?: 'building' | 'soldier' | 'hero';
  /** shown only on the portrait badge */
  level?: number;
  points?: number;
  name: string;
  /** a building's short type (防御建筑) */
  kind?: string;
  /** bars, attributes, progress: the main column between the name and the status row */
  main: ComponentChildren;
  /** the status row, pinned to the bottom of the main column */
  status?: ComponentChildren;
  combat: ComponentChildren;
  /** inventory for heroes, garrison for buildings */
  slots?: ComponentChildren;
  /** 战力 (units/power.ts), shown under the portrait */
  power?: number;
  /** portrait click: moves the camera to the unit */
  onPortrait?: () => void;
}

const POWER_TIP = tipOf(t`战力`, undefined, () => [
  t`持续输出（含暴击、射程）、有效生命（含护甲、闪避）与移速的综合评分`,
  t`英雄另计已学技能等级与装备特效`,
]);

/** The portrait's hover note: kind, level and unspent points (shown only as badges on it), what a click does. */
function portraitLines(p: SelCardProps): string[] {
  const lines = [p.kind ?? '', p.level !== undefined ? t`等级 ${p.level}` : ''];
  if (p.points) lines.push(t`${p.points} 点技能点未分配`);
  if (p.onPortrait) lines.push(t`点击：镜头移到这里`);
  return lines.filter(Boolean);
}

/** The portrait with the level badge, clickable when onPortrait is set, and the power line under it. */
function Portrait(p: SelCardProps): JSX.Element {
  const cls = `${p.foe ? 'portrait well foe' : 'portrait well'}${p.onPortrait ? ' go' : ''}`;
  const inner = (
    <>
      <PortraitImage icon={p.icon} model={p.model} />
      {p.managed && <ControlBadge kind={p.managed} />}
      {p.level !== undefined && <b class="lvb num">{p.level}</b>}
      {!!p.points && <b class="skill-points num">+{p.points}</b>}
    </>
  );
  const tips = tipHandlers(() => ({ rich: { title: p.name, lines: portraitLines(p) } }));
  return (
    <div class="pcol">
      {p.onPortrait ? (
        <button type="button" class={cls} aria-label={t`镜头移到${p.name}`} onClick={p.onPortrait} {...tips}>
          {inner}
        </button>
      ) : (
        <div class={cls} {...tips}>
          {inner}
        </div>
      )}
      {!p.foe && <ControlButton />}
      {p.power !== undefined && (
        <div class="power" {...tipHandlers(POWER_TIP)}>
          {t`战力`} <b class="num">{p.power}</b>
        </div>
      )}
    </div>
  );
}

export function SelCard(p: SelCardProps): JSX.Element {
  return (
    <div class={p.slots ? 'selc with-slots' : 'selc'}>
      <Portrait {...p} />
      <div class="main">
        <h3 {...tipHandlers(tipOf(p.name))} class={p.foe ? 'foe' : undefined}>
          <span class="hud-name">{p.name}</span>
          {p.kind && <small class="kind">{p.kind}</small>}
        </h3>
        {p.main}
        <div class="st-row">{p.status}</div>
      </div>
      <div class="col-rule" />
      {p.combat}
      {p.slots && <div class="col-rule" />}
      {p.slots && <div class="slots">{p.slots}</div>}
    </div>
  );
}
