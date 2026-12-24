// The five calamities on the HUD: 灾厄苏醒 at the right edge (who sleeps, who is bred, how long, who is out) and up to
// five boss bars side by side under the wave plaque. What they say comes from calamity-watch.ts.
import type { JSX } from 'preact';
import { CALAMITY_DEEDS } from '../data/calamity-lore.ts';
import { CALAMITY_TABLE, CRADLES } from '../data/calamity-nests.ts';
import { BOND } from '../data/calamity-war.ts';
import { FIEND_KEY } from '../data/calamity-wild.ts';
import { t } from '../i18n/t.ts';
import { camFocus } from '../render/camera.ts';
import { focusGame } from './actions.ts';
import { FATES, type FiendBar, fiendBars, type WatchRow, watchRows } from './calamity-watch.ts';
import { mmss, pctOf } from './format.ts';
import { Icon } from './icons/icon.tsx';
import { type RichTip, tick } from './state.ts';
import { tipHandlers } from './tooltip.tsx';

const goTo = (at: { x: number; z: number } | undefined) => (): void => {
  if (at) camFocus(at.x, at.z);
  focusGame();
};

function rowTip(r: WatchRow): RichTip {
  const nest = CALAMITY_TABLE[CRADLES[r.kind].key].name;
  return {
    title: r.name,
    rows: [{ k: t`巢穴`, v: r.at ? nest : t`${nest}（位置未侦察）` }],
    lines: [CALAMITY_DEEDS[r.kind]],
  };
}
function Row({ r }: { r: WatchRow }): JSX.Element {
  return (
    <button
      type="button"
      class={`cw-row ${r.fate}${r.soon ? ' soon' : ''}`}
      data-kind={r.kind}
      aria-disabled={r.at ? undefined : 'true'}
      onClick={goTo(r.at)}
      {...tipHandlers(() => ({ rich: rowTip(r) }))}
    >
      <Icon name={FIEND_KEY[r.form]} />
      <b>{r.name}</b>
      <small>{FATES[r.fate]}</small>
      {r.left >= 0 && <span class="num">{mmss(r.left)}</span>}
    </button>
  );
}
export function CalamityWatch(): JSX.Element | null {
  tick.value;
  const rows = watchRows();
  if (!rows.length) return null;
  return (
    <section id="calamity-watch" class="hud frame" aria-label={t`灾厄苏醒`}>
      <h4>{t`灾厄苏醒`}</h4>
      {rows.map((r) => (
        <Row key={r.kind} r={r} />
      ))}
    </section>
  );
}

function barTip(b: FiendBar): RichTip {
  const lines = b.bond
    ? [t`灾厄共鸣 ${b.bond} 层：伤害 +${pctOf(BOND.might * b.bond)}，受到的伤害 -${pctOf(BOND.hide * b.bond)}`]
    : [];
  return { title: b.name, rows: [{ k: t`生命`, v: `${Math.ceil(b.hp)} / ${Math.ceil(b.mhp)}` }], lines };
}
export function FiendBars(): JSX.Element | null {
  tick.value;
  const bars = fiendBars();
  if (!bars.length) return null;
  return (
    <div id="fiendbars">
      {bars.map((b) => (
        <button
          key={b.who}
          type="button"
          class={b.woken ? 'fb woken' : 'fb'}
          onClick={goTo(b.at)}
          {...tipHandlers(() => ({ rich: barTip(b) }))}
        >
          <Icon name={FIEND_KEY[b.form]} frame="enemy" />
          <b>{b.name}</b>
          {b.bond > 0 && <i class="num">{b.bond}</i>}
          <span class="bar">
            <span class="fill" style={{ width: `${(100 * b.share).toFixed(1)}%` }} />
          </span>
        </button>
      ))}
    </div>
  );
}
