// Control group bar: one button per non-empty group (key, size or building); highlights the active group and shows
// its unit / building breakdown on hover. A click recalls it, twice jumps there.
import type { JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { groups, type Selection, selGroup } from '../input/selection.ts';
import { focusGame, recallGroup } from './actions.ts';
import { groupHp } from './group-hp.ts';
import { groupKey } from './hotkeys.ts';
import { pressed, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** A building group shows its first building's name (×n when it holds several), a soldier group its size. */
function label(g: Selection): string {
  const [b] = g.bs;
  if (!b) return `×${g.units.size}`;
  return g.bs.size > 1 ? `${b.def.name}×${g.bs.size}` : b.def.name;
}

function composition(g: Selection): string {
  const counts = new Map<string, number>();
  for (const s of g.units) counts.set(s.def.name, (counts.get(s.def.name) ?? 0) + 1);
  for (const b of g.bs) counts.set(b.def.name, (counts.get(b.def.name) ?? 0) + 1);
  return [...counts.entries()].map(([name, c]) => (c > 1 ? `${name} ×${c}` : name)).join(' · ');
}

function groupTipLines(g: Selection): string[] {
  const { frac } = groupHp(g);
  return [composition(g), t`平均生命 ${Math.round(frac * 100)}%`, t`单击选中 · 双击聚焦镜头`];
}

function HpBar({ g }: { g: Selection }): JSX.Element {
  const { frac, low } = groupHp(g);
  return <i class={low ? 'ghp low' : 'ghp'} style={{ width: `${Math.round(frac * 100)}%` }} />;
}

export function GroupBar(): JSX.Element {
  tick.value;
  const active = selGroup();
  return (
    <div id="groups" role="toolbar" aria-label={t`编队`}>
      {groups.map((g, n) =>
        g.bs.size || g.units.size ? (
          <button
            key={groupKey(n)}
            type="button"
            class="bev"
            data-group={n}
            aria-pressed={pressed(active === n)}
            {...tipHandlers(tipOf(t`编队 ${groupKey(n)}`, groupKey(n), () => groupTipLines(g)))}
            onClick={() => {
              recallGroup(n);
              focusGame();
            }}
          >
            <b>{groupKey(n)}</b>
            {label(g)}
            <HpBar g={g} />
          </button>
        ) : null,
      )}
    </div>
  );
}
