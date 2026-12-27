// Only run on the authority. The current picture goes out first, so painting never waits for
// the backup. It travels in its own structured clone and cannot alias the host's live view.
import { CMD } from '../sim/commands.ts';
import { DEV } from '../sim/game-state.ts';
import { captureCheckpoint } from './checkpoint.ts';
import type { RecoveryPoint } from './protocol.ts';

/** Send only the arrays owned by the snapshot. In particular, no live simulation column or
 *  Wasm memory belongs in the transfer list. The sender must serialize before returning. */
export function sendCheckpoint(send: (point: RecoveryPoint, buffers: ArrayBuffer[]) => void): void {
  const save = captureCheckpoint('refresh');
  const buffers = [save.sol.list.data];
  for (const group of [save.grid, save.vis, save.projs.cols, save.z.cols, { run: save.run }]) {
    for (const column of Object.values(group)) buffers.push(column.buffer);
  }
  send({ type: 'checkpoint', save, god: DEV.god, logged: CMD.log.length }, buffers);
}
