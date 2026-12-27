// The desktop client's files come through memory it shares with the page: its fetch reads 86 MB/s (shared_file.rs).
import type { MODEL_SOURCE } from '@wc3dev/render';
import { tauriInvoke } from '../app/tauri.ts';

interface SharedMemory {
  addEventListener(
    type: 'sharedbufferreceived',
    fn: (e: { additionalData: number; getBuffer(): ArrayBuffer }) => void,
  ): void;
  releaseBuffer(bytes: ArrayBuffer): void;
}
type Shell = Window & { chrome: { webview: SharedMemory } };

/** Lends a file's bytes to `use`, which must copy what it keeps. Undefined in a browser, which fetches faster. */
export function shellFiles(): typeof MODEL_SOURCE.lend {
  const invoke = tauriInvoke();
  if (!invoke || import.meta.env.DEV) return undefined;
  const { webview } = (window as unknown as Shell).chrome;
  const waiting = new Map<number, (bytes: ArrayBuffer) => void>();
  let next = 0;
  webview.addEventListener('sharedbufferreceived', (e) => {
    const bytes = e.getBuffer();
    const use = waiting.get(e.additionalData);
    waiting.delete(e.additionalData);
    try {
      use?.(bytes);
    } finally {
      webview.releaseBuffer(bytes);
    }
  });
  return (url, use) =>
    new Promise((done, fail) => {
      const id = next++;
      waiting.set(id, (bytes) => {
        try {
          use(bytes);
          done();
        } catch (e) {
          fail(e);
        }
      });
      invoke('send_file', { id, path: new URL(url, location.href).pathname }).catch((e) => {
        waiting.delete(id);
        fail(Error(String(e)));
      });
    });
}
