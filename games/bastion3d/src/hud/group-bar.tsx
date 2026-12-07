// Control group bar: one button per non-empty group (key, size or building); a click recalls it, twice jumps there.
import type { JSX } from 'preact';
import { groups, type Selection } from '../selection.ts';
import { focusGame, recallGroup } from './actions.ts';
import { groupKey } from './hotkeys.ts';
import { tick } from './state.ts';

const label = (g: Selection): string => (g.b ? g.b.def.name : `×${g.units.size}`);

export function GroupBar(): JSX.Element {
  tick.value;
  return (
    <div id="groups" role="toolbar" aria-label="编队">
      {groups.map((g, n) =>
        g.b || g.units.size ? (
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
