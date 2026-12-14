// 鼠标锁定 in the Tauri desktop shell: the real OS cursor is confined to the window (the shell's set_cursor_grab)
// instead of a pointer lock, so opening a menu never moves it. A pointer lock parks the OS cursor where the lock began
// (mid-window in WebView2) and shows it there again on unlock; the browser build keeps the lock (camera.ts).
import { tauriInvoke } from '../app/tauri.ts';

const invoke = tauriInvoke();
/** The desktop shell confines the cursor itself (no pointer lock, no drawn cursor). */
export const NATIVE_GRAB = invoke !== null;

/** The desktop window covers the screen (native fullscreen): the OS cursor image can freeze there while the cursor
 *  moves, so the page hides it (.drawn-cursor) and the drawn cursor follows the real one (camera.ts). */
export const drawnCursor = (): boolean => NATIVE_GRAB && innerWidth >= screen.width && innerHeight >= screen.height;

/** Confines (true) or frees (false) the cursor (pointer-lock.ts calls it once per change). */
export function setGrab(on: boolean): void {
  invoke?.('set_cursor_grab', { grab: on }).catch(() => {});
}
