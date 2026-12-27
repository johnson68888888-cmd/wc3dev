// Garrison orders from the HUD: right click on a building with slots sends the selected soldiers in; unloading works
// from the building's selection roster (one soldier or all) and from the building's command card.
import type { Building } from '../buildings/buildings.ts';
import { fxMarker } from '../fx/order-marker.ts';
import { t } from '../i18n/t.ts';
import { sel } from '../input/selection.ts';
import { command } from '../sim/commands.ts';
import { ackSelected } from '../units/unit-ack.ts';
import { focusGame, report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
import { refresh } from './state.ts';
import { hideTip } from './tooltip.tsx';

/** The selected soldiers walk into `b`; false when `b` has no slots or no soldier is selected. */
export function garrisonOn(b: Building): boolean {
  if (!b.def.garrison || !sel.units.size) return false;
  const reason = command({ t: 'garrison', ids: [...sel.units].map((s) => s.id), id: b.id });
  report(reason);
  if (!reason) {
    fxMarker(b.x, b.z);
    ackSelected('order', 'garrison');
  }
  return true;
}

/** Releases one garrisoned soldier by slot index and refreshes the HUD. */
export function unloadOne(b: Building, slot: number): void {
  hideTip();
  report(command({ t: 'unload', id: b.id, slot }));
  focusGame();
  refresh();
}

/** Releases every soldier garrisoned inside `b` and refreshes the HUD. */
export function unloadAll(b: Building): void {
  hideTip();
  report(command({ t: 'unload', id: b.id }));
  focusGame();
  refresh();
}

/** Unload button for `b`'s card; false while nobody is inside. */
export function unloadCmd(b: Building): CardCmd | false {
  return (
    b.garN > 0 && {
      act: 'unload',
      icon: 'unload',
      name: t`全部撤出`,
      key: '',
      tip: t`将驻守的 ${b.garN} 名士兵全部撤出建筑`,
      run: () => unloadAll(b),
    }
  );
}
