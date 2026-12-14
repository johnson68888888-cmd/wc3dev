// Control group bar: one button per non-empty group (key, size or building); a click recalls it, twice jumps there.
import type { JSX } from 'preact';
import { groups, type Selection } from '../input/selection.ts';
import { focusGame, recallGroup } from './actions.ts';
import { groupHp } from './group-hp.ts';
import { groupKey } from './hotkeys.ts';
import { tick } from './state.ts';

/** A building group shows its first building's name (×n when it holds several), a soldier group its size. */
function label(g: Selection): string {
  const [b] = g.bs;
  if (!b) return `×${g.units.size}`;
  return g.bs.size > 1 ? `${b.def.name}×${g.bs.size}` : b.def.name;
}

function HpBar({ g }: { g: Selection }): JSX.Element {
  const { frac, low } = groupHp(g);
  return <i class={low ? 'ghp low' : 'ghp'} style={{ width: `${Math.round(frac * 100)}%` }} />;
}

export function GroupBar(): JSX.Element {
  tick.value;
  return (
    <div id="groups" role="toolbar" aria-label="编队">
      {groups.map((g, n) =>
        g.bs.size || g.units.size ? (
          <button
            key={groupKey(n)}
            type="button"
            class="bev"
            data-group={n}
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
