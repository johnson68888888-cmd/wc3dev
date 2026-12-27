// The dedicated battle worker owns a complete simulation, including the Wasm kernels.
// Post a completed picture before doing any recovery work, always on the same ordered channel.
import { Authority } from './authority.ts';
import type { BattleRequest, CheckpointHeader, RecoveryPoint } from './protocol.ts';
import { sendCheckpoint } from './recovery.ts';

const authority = new Authority();
// Two consecutive messages from this same task. The small header lets the host leave the
// much larger message serialized, even when thousands of spell records are in flight.
function checkpoint(point: RecoveryPoint, transfer: ArrayBuffer[]): void {
  const header: CheckpointHeader = { type: 'checkpoint-header', step: point.save.g.step, logged: point.logged };
  self.postMessage(header);
  self.postMessage(point, { transfer });
}
self.onmessage = (event: MessageEvent<BattleRequest>): void => {
  const m = event.data;
  const result = authority.dispatch(m);
  self.postMessage(result, { transfer: result.type === 'picture' ? [result.frame.bytes] : [] });
  if (m.type === 'turn' && m.checkpoint && result.type === 'picture' && result.step) sendCheckpoint(checkpoint);
};
