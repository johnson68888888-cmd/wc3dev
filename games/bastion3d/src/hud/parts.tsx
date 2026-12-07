// Small pieces of the selection panel: action buttons that give focus back to the game, health bars, stat rows.
import type { ButtonHTMLAttributes, ComponentChildren, JSX } from 'preact';
import { focusGame } from './actions.ts';

type ActProps = {
  act: string;
  onClick: (e: MouseEvent) => void;
  children: ComponentChildren;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>;

/** A panel button (`data-act` for tests); hotkeys keep working after a click. */
export function Act({ act, onClick, children, ...rest }: ActProps): JSX.Element {
  const run = (e: MouseEvent): void => {
    onClick(e);
    focusGame();
  };
  return (
    <button type="button" data-act={act} onClick={run} {...rest}>
      {children}
    </button>
  );
}

/** Health fractions above which a coloured bar is high (green) or mid (amber); below both it is low (red). */
const HP_COLOR = { high: 0.5, mid: 0.25 } as const;

export function hpColor(f: number): string {
  return f > HP_COLOR.high ? 'var(--hp-high)' : f > HP_COLOR.mid ? 'var(--hp-mid)' : 'var(--hp-low)';
}

export function HpBar({ f, colored }: { f: number; colored: boolean }): JSX.Element {
  const background = colored ? hpColor(f) : undefined;
  return (
    <div class="hp">
      <i style={{ width: `${(f * 100).toFixed(0)}%`, background }} />
    </div>
  );
}

/** Label / value rows (attack, range, speed, ...). */
export function StatRows({ rows }: { rows: readonly (readonly [string, string | number])[] }): JSX.Element {
  return (
    <dl class="stats">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
