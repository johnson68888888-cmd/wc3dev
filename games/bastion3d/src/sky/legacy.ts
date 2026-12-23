// What the fall of the wild emperor leaves behind: a record for the rest of the match, saved and hashed with the map's
// state (scenario/scn-state.ts emperorFell). It is written once, when his second form falls; his first form's end, a
// hired emperor's death, a load or a second summons never touch it. The horde's right to breed the five calamities is
// to hang on `emperorFell()` and on the event E.emperorFell; nothing reads them for that yet.
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';

export const emperorFell = (): boolean => G.scn.emperorFell > 0;
export function recordEmperor(x: number, z: number): void {
  if (emperorFell()) return;
  G.scn.emperorFell = Math.max(G.time, 1e-3);
  EV.emit(E.emperorFell, x, 0, z);
}
