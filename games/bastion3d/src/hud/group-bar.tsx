// Control group bar: one button per non-empty group (key, size or building); a click recalls it, twice jumps there.
import type { JSX } from 'preact';
import { groups, type Selection } from '../selection.ts';
import { focusGame, recallGroup } from './actions.ts';
import { groupKey } from './hotkeys.ts';
import { tick } from './state.ts';

/** A building group shows its first building's name (×n when it holds several), a soldier group its size. */
function label(g: Selection): string {
  const [b] = g.bs;
  if (!b) return `×${g.units.size}`;
  return g.bs.size > 1 ? `${b.def.name}×${g.bs.size}` : b.def.name;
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
          </button>
        ) : null,
      )}
    </div>
  );
}
