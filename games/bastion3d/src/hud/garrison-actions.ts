// Garrison orders from the HUD: right click on a building with slots sends the selected soldiers in; the building's
// card offers unload while anyone is inside (garrison.ts holds the rules).
import type { Building } from '../buildings.ts';
import { command } from '../commands.ts';
import { fxMarker } from '../order-marker.ts';
import { sel } from '../selection.ts';
import { ackSelected } from '../unit-ack.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';

/** The selected soldiers walk into `b`; false when `b` has no slots or no soldier is selected. */
export function garrisonOn(b: Building): boolean {
  if (!b.def.garrison || !sel.units.size) return false;
  const reason = command({ t: 'garrison', ids: [...sel.units].map((s) => s.id), id: b.id });
  report(reason);
  if (!reason) {
    fxMarker(b.x, b.z);
    ackSelected('order');
  }
  return true;
}

/** Unload button for `b`'s card; false while nobody is inside. */
export function unloadCmd(b: Building): CardCmd | false {
  return (
    b.garN > 0 && {
      act: 'unload',
      icon: 'unload',
      name: '卸下',
      key: '',
      tip: `驻守的 ${b.garN} 名士兵全部出来`,
      run: () => report(command({ t: 'unload', id: b.id })),
    }
  );
}
