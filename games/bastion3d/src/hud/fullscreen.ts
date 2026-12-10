// Fullscreen control for both Tauri desktop (native borderless fullscreen where Esc never exits) and browsers.
import { signal } from '@preact/signals';
import { interceptKeys } from '@wc3dev/input';

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
type TauriWindow = Window & { __TAURI_INTERNALS__?: { invoke?: TauriInvoke } };
type KeyLockNav = Navigator & { keyboard?: { lock?(keys: string[]): Promise<void>; unlock?(): void } };

/** Live fullscreen state reflected by the top-bar 全屏 / 退出全屏 button. */
export const fullscreenOn = signal(false);

let initialized = false;

function tauriInvoker(): TauriInvoke | null {
  return (globalThis.window as TauriWindow | undefined)?.__TAURI_INTERNALS__?.invoke ?? null;
}

/** Toggles fullscreen: uses Tauri native borderless fullscreen (Esc stays in-game) or browser Fullscreen API. */
export async function toggleFullscreen(): Promise<void> {
  const invoke = tauriInvoker();
  if (invoke) {
    fullscreenOn.value = await invoke<boolean>('toggle_fullscreen').catch(() => fullscreenOn.value);
    return;
  }
  const nav = navigator as KeyLockNav;
  if (document.fullscreenElement) {
    nav.keyboard?.unlock?.();
    await document.exitFullscreen().catch(() => {});
  } else {
    await document.documentElement.requestFullscreen?.().catch(() => {});
    await nav.keyboard?.lock?.(['Escape']).catch(() => {});
  }
  fullscreenOn.value = !!document.fullscreenElement;
}

/** Wires F11 / Alt+Enter fullscreen shortcuts and keeps fullscreenOn synced across Tauri and browser modes. */
export function initFullscreen(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;
  const invoke = tauriInvoker();
  if (invoke) {
    void invoke<boolean>('is_fullscreen')
      .then((on) => {
        fullscreenOn.value = on;
      })
      .catch(() => {});
  } else {
    fullscreenOn.value = !!document.fullscreenElement;
  }

  interceptKeys((e) => {
    if (e.repeat) return false;
    if (e.code === 'F11' || (e.altKey && e.code === 'Enter')) {
      void toggleFullscreen();
      return true;
    }
    return false;
  });

  document.addEventListener('fullscreenchange', () => {
    const inv = tauriInvoker();
    if (inv) {
      if (!document.fullscreenElement) return;
      // Upgrade accidental WebView2 DOM fullscreen into Tauri native borderless fullscreen so Esc stays in-game.
      void document
        .exitFullscreen()
        .then(() => inv<boolean>('set_fullscreen', { fullscreen: true }))
        .then((on) => {
          fullscreenOn.value = on;
        })
        .catch(() => {});
      return;
    }
    fullscreenOn.value = !!document.fullscreenElement;
    if (!fullscreenOn.value) (navigator as KeyLockNav).keyboard?.unlock?.();
  });
}
