// The launcher's one option row (map options, world rules): a name with its explanation and default in the tooltip,
// then the choices side by side. A row off its default is marked at the name.
import type { JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { pressed } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

export interface OptionItem {
  key: string;
  name: string | number;
  on: boolean;
}

/** The name cell shared by every launcher row. */
function OptionName(p: { label: string; tip: string; def?: string; changed?: boolean }): JSX.Element {
  const lines = () => (p.def ? [p.tip, t`默认：${p.def}`] : [p.tip]);
  return (
    <span
      class="opt-name has-tip"
      data-changed={p.changed ? 'true' : undefined}
      {...tipHandlers(tipOf(p.label, undefined, lines))}
    >
      {p.label}
    </span>
  );
}

/** `attr` is the data attribute the choices carry (`map` or `rule`); `why` greys the row and says so on hover. */
export function OptionRow(p: {
  label: string;
  tip: string;
  attr: 'map' | 'rule';
  items: readonly OptionItem[];
  onPick: (i: number) => void;
  def?: string;
  changed?: boolean;
  why?: { need: string; lines: string[] };
}): JSX.Element {
  const why = p.why;
  return (
    <div class="opt-row">
      <OptionName label={p.label} tip={p.tip} def={p.def} changed={p.changed} />
      <fieldset class="opt-seg" aria-label={p.label}>
        {p.items.map((o, i) => (
          <button
            type="button"
            class="bev"
            key={o.key}
            {...{ [`data-${p.attr}`]: o.key }}
            aria-disabled={why ? 'true' : undefined}
            aria-pressed={pressed(o.on)}
            {...(why ? tipHandlers(() => ({ rich: { title: p.label, ...why } })) : {})}
            onClick={() => {
              if (!why) p.onPick(i);
            }}
          >
            {o.name}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
