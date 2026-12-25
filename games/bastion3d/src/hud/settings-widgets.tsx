// Settings rows, the one layout every settings tab uses: a titled group of rows, each a name on the left and its
// control (choice buttons, switch, slider or action buttons) in one shared column on the right.
import type { ComponentChildren, JSX } from 'preact';
import { PREF_DEFAULTS, PREFS, type Prefs, setPref } from '../app/prefs.ts';
import { t } from '../i18n/t.ts';
import { pressed, refresh } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** A titled block of rows. */
export function SetGroup({ title, children }: { title: string; children: ComponentChildren }): JSX.Element {
  return (
    <section class="set-group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/** The name cell of a row: marked when the value is off its default; the tooltip explains it and names the default. */
function RowName(p: { label: string; tip?: string; def?: string; changed?: boolean }): JSX.Element {
  const lines = [...(p.tip ? [p.tip] : []), ...(p.def === undefined ? [] : [t`默认：${p.def}`])];
  if (!lines.length) return <span class="set-name">{p.label}</span>;
  return (
    <span
      class="set-name has-tip"
      data-changed={p.changed ? 'true' : undefined}
      {...tipHandlers(tipOf(p.label, undefined, () => lines))}
    >
      {p.label}
    </span>
  );
}

/** A row of choice buttons for one pref (aria-pressed on the current one). */
export function PickRow<T extends string | number>(p: {
  name: keyof Prefs | 'lang';
  label: string;
  tip?: string;
  rows: readonly { key: T; name: string }[];
  now: T;
  set: (v: T) => void;
}): JSX.Element {
  const def = p.name === 'lang' ? p.now : PREF_DEFAULTS[p.name];
  const defName = p.name === 'lang' ? undefined : p.rows.find((r) => r.key === def)?.name;
  return (
    <div class="set-row">
      <RowName label={p.label} tip={p.tip} def={defName} changed={p.now !== def} />
      <fieldset class="set-seg" aria-label={p.label}>
        {p.rows.map((r) => (
          <button
            type="button"
            class="bev"
            key={r.key}
            data-pref={`${p.name}:${r.key}`}
            aria-pressed={pressed(p.now === r.key)}
            onClick={() => {
              p.set(r.key);
              refresh();
            }}
          >
            {r.name}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

/** An on / off row with its own state (`act` marks the box for tests and automation). */
export function CheckRow(p: {
  label: string;
  tip?: string;
  act?: string;
  pref?: keyof Prefs;
  /** what a fresh install has */
  def?: boolean;
  on: boolean;
  set: (on: boolean) => void;
}): JSX.Element {
  return (
    <label class="set-row">
      <RowName
        label={p.label}
        tip={p.tip}
        def={p.def === undefined ? undefined : p.def ? t`开` : t`关`}
        changed={p.def !== undefined && p.on !== p.def}
      />
      <input
        type="checkbox"
        class="switch"
        data-act={p.act}
        data-pref={p.pref}
        checked={p.on}
        onChange={(e) => {
          p.set(e.currentTarget.checked);
          refresh();
        }}
      />
    </label>
  );
}

/** An on / off row for one boolean pref. */
export function PrefCheck({ name, label, tip }: { name: keyof Prefs; label: string; tip?: string }): JSX.Element {
  return (
    <CheckRow
      label={label}
      tip={tip}
      pref={name}
      def={PREF_DEFAULTS[name] as boolean}
      on={PREFS[name] as boolean}
      set={(on) => setPref(name, on)}
    />
  );
}

/** A slider row with its value at the end. */
export function RangeRow(p: {
  name: keyof Prefs;
  label: string;
  tip?: string;
  min: number;
  max: number;
  step?: number;
  now: number;
  /** the value as shown at the end of the row */
  show?: (v: number) => number;
  set: (v: number) => void;
}): JSX.Element {
  const def = PREF_DEFAULTS[p.name] as number;
  const show = p.show ?? ((v: number) => v);
  const fill = ((p.now - p.min) / (p.max - p.min)) * 100;
  return (
    <label class="set-row">
      <RowName label={p.label} tip={p.tip} def={String(show(def))} changed={p.now !== def} />
      <span class="set-range">
        <input
          type="range"
          min={p.min}
          max={p.max}
          step={p.step}
          value={p.now}
          data-pref={p.name}
          style={{ '--fill': `${fill}%` }}
          onInput={(e) => {
            p.set(e.currentTarget.valueAsNumber);
            refresh();
          }}
        />
        <b class="num">{show(p.now)}</b>
      </span>
    </label>
  );
}

/** A row whose control is one or more buttons. */
export function ActionRow(p: { label: string; tip?: string; children: ComponentChildren }): JSX.Element {
  return (
    <div class="set-row">
      <RowName label={p.label} tip={p.tip} />
      <div class="set-acts">{p.children}</div>
    </div>
  );
}
