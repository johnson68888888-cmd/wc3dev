// The buttons of the player's machines: their switch and the overloader's rush.
import type { Building } from '../buildings/buildings.ts';
import { OVERLOAD } from '../data/sky-grid.ts';
import { t } from '../i18n/t.ts';
import { sameKindBuildings } from '../input/selection.ts';
import { command } from '../sim/commands.ts';
import { reasonText } from '../sim/reason.ts';
import { mechOf, worksOf } from '../sky/grid.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
import { hotkey, trainKey } from './hotkeys.ts';

/** Switches the selected machines of one kind: on when any of them is off. */
export function switchSelected(): boolean {
  const drawing = sameKindBuildings().filter((b) => {
    const w = worksOf(b);
    return !!w && mechOf(w).power < 0;
  });
  if (!drawing.length) return false;
  const on = drawing.some((b) => worksOf(b)?.off);
  report(command({ t: 'mechPower', ids: drawing.map((b) => b.id), on }));
  return true;
}
/** Starts the rush of the selected overloaders that are ready. */
export function overloadSelected(): boolean {
  const list = sameKindBuildings().filter((b) => worksOf(b) && b.def.mech?.id === 'P04');
  if (!list.length) return false;
  const why = list.map((b) => command({ t: 'overload', id: b.id }));
  if (why.every(Boolean)) report(why[0]);
  return true;
}
export function mechCmds(b: Building): CardCmd[] {
  const w = worksOf(b);
  if (!w || mechOf(w).power > 0) return [];
  const cmds: CardCmd[] = [];
  if (mechOf(w).id === 'P04')
    cmds.push({
      act: 'overload',
      icon: 'status:overdrive',
      name: t`超载`,
      key: trainKey(0),
      tip: t`${OVERLOAD.r} 米内的机械塔攻速提高 ${Math.round((OVERLOAD.rush - 1) * 100)}%，持续 ${OVERLOAD.lasts} 秒`,
      run: overloadSelected,
      on: w.rush > 0,
      need: w.run ? '' : reasonText('noPower'),
      disabled: !w.run || w.cool > 0,
      sweep: w.cool > 0 ? { left: w.cool, total: OVERLOAD.wait } : undefined,
    });
  cmds.push({
    act: 'mechPower',
    icon: 'status:switchedOff',
    name: w.off ? t`启用` : t`停用`,
    key: hotkey('upgrade'),
    tip: w.off ? t`重新接入电力` : t`停下来，把电让给别的机械设施`,
    run: switchSelected,
    on: w.off,
  });
  return cmds;
}
