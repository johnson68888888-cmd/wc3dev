// Playwright: Esc with nothing to cancel opens the game menu (sim paused); Esc closes it and resumes; the settings
// page, a slot save that enables 读档, and back to the start menu.
import { expect, test } from '@playwright/test';
import { openGame, watchErrors } from '../../../e2e-utils.ts';
import { ev, open, putLegacy } from './view.ts';

test('Esc game menu: pause, resume, settings page, save, back to the start menu', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const menu = page.locator('#game-menu');
  await ev(page, '__dbg.setSpeed(2); __dbg.sel.units.clear(); __dbg.sel.bs.clear(); __dbg.sel.z = null');

  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();
  await expect(menu.locator('[data-act="exit"]')).toHaveCount(0);
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(2);

  await page.keyboard.press('Escape');
  await menu.locator('[data-act="settings"]').click();
  await menu.locator('[data-tab="sound"]').click();
  await expect(menu.locator('[data-pref="volFx"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu.locator('[data-act="resume"]')).toBeVisible();

  await menu.locator('[data-act="slots"]').click();
  const slot = menu.locator('[data-slot="1"]');
  await expect(slot.locator('[data-act="load"]')).toBeDisabled();
  await slot.locator('[data-act="load"]').hover();
  await expect(page.locator('#tip')).toContainText('该存档位为空');
  await slot.locator('[data-act="save"]').click();
  await expect(page.locator('#msgs')).toContainText('已存入存档位 1', { timeout: 20_000 });
  await expect(slot.locator('[data-act="load"]')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(menu.locator('[data-act="resume"]')).toBeVisible();
  await menu.locator('[data-act="restart"]').click();
  await expect(menu.locator('[data-act="confirm-restart"]')).toBeVisible();
  await menu.locator('[data-act="cancel-restart"]').click();
  await expect(menu.locator('[data-act="resume"]')).toBeVisible();
  await menu.locator('[data-act="quit"]').click();
  await expect(menu.locator('[data-act="confirm-quit"]')).toBeVisible();
  await menu.locator('[data-act="cancel-quit"]').click();
  await expect(menu.locator('[data-act="resume"]')).toBeVisible();
  await menu.locator('[data-act="quit"]').click();
  await menu.locator('[data-act="confirm-quit"]').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#b-load')).toBeVisible();
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
  expect(errors).toEqual([]);
});

test('launcher vault drop requires confirmation', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await putLegacy(page, { vault: [{ base: 'bow', q: 3, lv: 5, aff: [] }] });
  await page.click('#menu [data-tab="legacy"]');
  await expect(page.locator('#menu [data-vault="0"]')).toBeVisible({ timeout: 10_000 });
  await page.locator('#menu .vault-body .x').click();
  await expect(page.locator('#game-menu [data-act="confirm-drop"]')).toBeVisible();
  await page.click('#game-menu [data-act="cancel-drop"]');
  await expect(page.locator('#menu [data-vault="0"]')).toBeVisible();
  await page.locator('#menu .vault-body .x').click();
  await page.click('#game-menu [data-act="confirm-drop"]');
  await expect(page.locator('#menu [data-vault="0"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** Runs in the page: the desktop client's commands, its files handed over in shared memory. */
function desktopShell(): void {
  type Lent = { additionalData: number; getBuffer(): ArrayBuffer };
  let receive = (_: Lent): void => {};
  let lent = 0;
  const webview = {
    addEventListener: (_: string, fn: typeof receive) => {
      receive = fn;
    },
    releaseBuffer: () => sessionStorage.setItem('lent', String(++lent)),
  };
  const invoke = async (cmd: string, args: { id: number; path: string }): Promise<boolean> => {
    if (cmd === 'quit_app') sessionStorage.setItem('quit', 'yes');
    if (cmd !== 'send_file') return false;
    const bytes = await (await fetch(args.path)).arrayBuffer();
    receive({ additionalData: args.id, getBuffer: () => bytes });
    return true;
  };
  Object.assign(window, { __TAURI_INTERNALS__: { invoke } });
  Object.assign(window, { chrome: { webview } });
}

test('desktop exit requires confirmation and cancel returns to the invoking menu', async ({ page }) => {
  await page.addInitScript(desktopShell);
  const errors = await open(page, (s) => page.click(s));
  const act = (key: string) => page.locator(`#game-menu [data-act="${key}"]`);
  await page.click('#top [data-act="menu"]');
  await act('exit').click();
  await act('cancel-exit').click();
  await act('settings').click();
  await act('exit').click();
  await page.keyboard.press('Escape');
  await expect(act('back')).toBeVisible();
  expect(await ev(page, 'sessionStorage.getItem("quit")')).toBeNull();
  await act('exit').click();
  await act('confirm-exit').click();
  expect(await ev(page, 'sessionStorage.getItem("quit")')).toBe('yes');
  // the models came as they do in the client
  expect(Number(await ev(page, 'sessionStorage.getItem("lent")'))).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});
