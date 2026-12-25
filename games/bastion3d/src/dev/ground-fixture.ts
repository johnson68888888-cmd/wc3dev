// The ground a lab page stands on: a new match with its neutral domains taken off.
import { startGame } from '../app/session.ts';
import type { MapSpec } from '../data/map.ts';
import { DRESSED } from '../scenario/domain-dress.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { type DomainSpot, domainsReset, drawBorders } from '../world/domain-ground.ts';

/** A new match on `map`, on nobody's ground but that of `domain`. The view paints the ground only after the match has
 *  begun, so what the map had planned is replaced in time. */
export async function freshGround(map: MapSpec, domain?: Pick<DomainSpot, 'id' | 'x' | 'z' | 'r'>): Promise<void> {
  const ready = startGame(1, map);
  const none = { lv: 0, away: 0, whole: true, march: false, held: [], sites: [], camps: [] };
  DRESSED.length = 0;
  domainsReset(domain ? [{ ...none, ...domain } as DomainSpot] : []);
  drawBorders();
  await ready;
  // nobody is left in it to be beaten, and nothing is to be won
  if (domain) G.scn.won[domain.id] = 1;
  command({ t: 'deputy', on: false });
}
