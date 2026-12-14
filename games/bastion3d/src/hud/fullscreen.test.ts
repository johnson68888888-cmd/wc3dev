// Vitest: in the desktop client the settings' fullscreen button and F11 go through the shell, so they leave native
// fullscreen too (a DOM-only toggle there could only enter it); 退出游戏 asks the shell to close.
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

test('desktop: leaving fullscreen goes through the shell and the state follows; quit closes the client', async () => {
  const calls: string[] = [];
  let full = true;
  const invoke = async (cmd: string) => {
    calls.push(cmd);
    if (cmd === 'toggle_fullscreen') full = !full;
    return full;
  };
  vi.stubGlobal('window', { __TAURI_INTERNALS__: { invoke } });
  const fs = await import('./fullscreen.ts');
  fs.fullscreenOn.value = true;
  await fs.toggleFullscreen();
  expect([fs.fullscreenOn.value, fs.CAN_QUIT]).toEqual([false, true]);
  fs.quitGame();
  expect(calls).toEqual(['toggle_fullscreen', 'quit_app']);
});

test('browser: no quit (a page cannot close its tab)', async () => {
  vi.stubGlobal('window', {});
  const fs = await import('./fullscreen.ts');
  expect(fs.CAN_QUIT).toBe(false);
});
