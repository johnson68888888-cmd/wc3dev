// The Tauri desktop shell's invoke bridge: null in a browser, so callers fall back to web APIs.

/** Calls a Rust command of the desktop shell (src-tauri) with JSON args or raw bytes. */
export type TauriInvoke = <T>(
  cmd: string,
  args?: Record<string, unknown> | Uint8Array | ArrayBuffer,
  opts?: { headers?: Record<string, string> },
) => Promise<T>;
type TauriWindow = Window & { __TAURI_INTERNALS__?: { invoke?: TauriInvoke } };

/** The desktop shell's invoke, or null when running in a browser. */
export function tauriInvoke(): TauriInvoke | null {
  return (globalThis.window as TauriWindow | undefined)?.__TAURI_INTERNALS__?.invoke ?? null;
}
