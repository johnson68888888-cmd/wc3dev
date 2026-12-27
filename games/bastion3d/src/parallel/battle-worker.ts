// The dedicated battle worker owns a complete simulation, including the Wasm kernels.
// The only transfer is its pooled picture storage. All live simulation memory stays attached.
import { Authority } from './authority.ts';
import type { BattleRequest } from './protocol.ts';

const authority = new Authority();
self.onmessage = (event: MessageEvent<BattleRequest>): void => {
  const result = authority.dispatch(event.data);
  self.postMessage(result, { transfer: result.type === 'picture' ? [result.frame.bytes] : [] });
};
