// The dedicated battle worker owns a complete simulation, including the Wasm kernels.
// Post a completed picture before doing any recovery work, always on the same ordered channel.
import { Authority } from './authority.ts';
import type { BattleRequest, RecoveryPoint } from './protocol.ts';
import { sendCheckpoint } from './recovery.ts';

const authority = new Authority();
const checkpoint = (point: RecoveryPoint, transfer: ArrayBuffer[]) => self.postMessage(point, { transfer });
self.onmessage = (event: MessageEvent<BattleRequest>): void => {
  const m = event.data;
  const result = authority.dispatch(m);
  self.postMessage(result, { transfer: result.type === 'picture' ? [result.frame.bytes] : [] });
  if (m.type === 'turn' && m.checkpoint && result.type === 'picture' && result.step) sendCheckpoint(checkpoint);
};
