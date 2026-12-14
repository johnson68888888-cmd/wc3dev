// The one selection panel for heroes, soldiers, zombies and buildings (docs/rules/ui-style.md): portrait with the
// level badge | name, bars, attributes and the status row | 攻击 and 护甲 over a small stat table | slots.
import type { ComponentChildren, JSX } from 'preact';
import { Icon, type IconName } from './icons/icon.tsx';
import type { TipRow } from './stat-tip.ts';
import { type TipContent, tipHandlers } from './tooltip.tsx';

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
        <div key={r.label} class="sr" {...(r.tip || r.rows ? tipHandlers(statTip(r.label, r.tip, r.rows)) : {})}>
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
  foe?: boolean;
  /** shown only on the portrait badge */
  level?: number;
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
}

export function SelCard(p: SelCardProps): JSX.Element {
  return (
    <div class={p.slots ? 'selc with-slots' : 'selc'}>
      <div class={p.foe ? 'portrait well foe' : 'portrait well'}>
        <Icon name={p.icon} />
        {p.level !== undefined && <b class="lvb num">{p.level}</b>}
      </div>
      <div class="main">
        <h3 class={p.foe ? 'foe' : undefined}>
          {p.name}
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
