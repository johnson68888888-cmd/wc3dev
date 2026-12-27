// The handoff and rolling recovery points carry path waypoints in addition to all live orders,
// buffs and poses. Keep the on-disk save format independent of the worker transport.
import { captureGame, type GameSnapshot, restoreGame } from '../save/save.ts';
import { DEV } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { type Stump, TREE_FELLS } from '../world/grid.ts';
import { rankWords, readRanks, writeRanks } from './ranks.ts';
import { BattleTape } from './tape.ts';

interface Army {
  n: number;
  data: ArrayBuffer;
}
export type Checkpoint = GameSnapshot<Army> & { fresh: Stump[] };

export function captureCheckpoint(mode: 'handoff' | 'refresh' = 'handoff'): Checkpoint {
  const words = rankWords();
  let total = words + SOL.length;
  for (const s of SOL) if (s.path) total += 2 * s.path.length;
  const tape = new BattleTape(new ArrayBuffer(total * 8));
  writeRanks(tape, words);
  const v = tape.reserve(0);
  let i = tape.position();
  for (const s of SOL) {
    v[i++] = s.path?.length ?? -1;
    if (!s.path) continue;
    for (let j = 0; j < s.path.length; j++) {
      v[i++] = s.path[j][0];
      v[i++] = s.path[j][1];
    }
  }
  if (i !== total) throw Error('Invalid army size');
  const snapshot = captureGame({ n: SOL.length, data: tape.buffer }, mode);
  const fresh = mode === 'refresh' ? TREE_FELLS.fresh : structuredClone(TREE_FELLS.fresh);
  return { ...snapshot, fresh };
}
function restoreArmy({ n, data }: Army): void {
  const tape = new BattleTape(data);
  SOL.length = 0;
  readRanks(tape, n);
  const v = tape.reserve(0);
  let i = tape.position();
  for (const s of SOL) {
    const count = v[i++];
    if (count < 0) continue;
    s.path = [];
    for (let j = 0; j < count; j++) s.path.push([v[i++], v[i++]]);
  }
  if (i !== v.length) throw Error('Invalid waypoint count');
}
export function resumeCheckpoint(checkpoint: Checkpoint, god: boolean, logged?: number): void {
  restoreGame(checkpoint, restoreArmy, logged);
  for (const stump of checkpoint.fresh) TREE_FELLS.fresh.push(stump);
  DEV.god = god;
}
