// Lobby: map settings in the start menu preview the layout and the game starts on the picked map; the end screen
// can go back to the lobby.
import { expect, test } from '@playwright/test';
import { openGame, watchErrors } from '../../../e2e-utils.ts';

test('lobby: pick size, water, relief, biome, weather and seed; preview; start builds that map', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  const preview = page.locator('#map-preview');
  await expect(preview).toHaveAttribute('data-n', '256', { timeout: 60_000 });
  for (const k of [
    'size:small',
    'spawn:center',
    'trees:dense',
    'water:lakes',
    'relief:highland',
    'biome:snow',
    'weather:rain',
  ]) {
    await page.click(`[data-map="${k}"]`);
    await expect(page.locator(`[data-map="${k}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.fill('#map-seed', '42');
  await expect(preview).toHaveAttribute('data-n', '144', { timeout: 60_000 });
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120_000 });
  const map = {
    seed: 42,
    size: 'small',
    spawn: 'center',
    trees: 'dense',
    water: 'lakes',
    relief: 'highland',
    biome: 'snow',
    weather: 'rain',
    fog: 'on',
  };
  expect(await page.evaluate('__dbg.G.map')).toEqual(map);
  // the end screen: 返回登录器 goes back to the launcher, which keeps the picked map
  await page.evaluate('__dbg.gameOver(false)');
  await expect(page.locator('#end')).toHaveAttribute('open', '', { timeout: 20_000 });
  // whatever was being placed is put away with its tip
  await expect(page.locator('#tip')).toBeHidden();
  expect(await page.evaluate('__dbg.place.key')).toBeNull();
  await page.click('#b-other');
  await expect(page.locator('#menu')).toHaveAttribute('open', '');
  await expect(page.locator('#map-seed')).toHaveValue('42');
  await page.click('#b-roll');
  await expect(page.locator('#map-seed')).not.toHaveValue('42');
  await page.click('#b-seed-back');
  await expect(page.locator('#map-seed')).toHaveValue('42');
  expect(errors).toEqual([]);
});

/** Launcher layout facts: aligned pick labels, labels past one line, elements outside the sheet. */
function menuLayout(): { labels: number[]; wrapped: string[]; spill: string[] } {
  const box = (e: Element): DOMRect => e.getBoundingClientRect();
  const labels = [...document.querySelectorAll('#menu .battle-map .opt-name')];
  const sheet = box(document.querySelector('#menu .sheet') as Element);
  return {
    labels: labels.map((e) => Math.round(box(e).width)),
    wrapped: labels
      .filter((e) => box(e).height > 2 * Number.parseFloat(getComputedStyle(e).fontSize))
      .map((e) => e.textContent ?? ''),
    // inside an SVG only the outer <svg> counts: an inner viewport (an atlas tile's <svg><image>) clips its children,
    // but their client rects still report the whole sprite sheet
    spill: [...document.querySelectorAll('#menu .sheet *')]
      .filter((e) => !(e.parentElement instanceof SVGElement))
      .filter((e) => box(e).width > 0 && (box(e).left < sheet.left - 1 || box(e).right > sheet.right + 1))
      // SVG className is an object: name an element by id, class attribute or tag, with its parent's class
      .map((e) => `${e.parentElement?.getAttribute('class') ?? ''} > ${e.id || e.getAttribute('class') || e.tagName}`),
  };
}

test('launcher layout: one-line aligned labels, one primary button, nothing spills across tabs', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await expect(page.locator('#b-start')).toHaveClass('go');
  for (const id of ['#b-load', '#b-replay']) await expect(page.locator(id)).not.toHaveClass(/\bgo\b/);
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    const m = await page.evaluate(menuLayout);
    expect(new Set(m.labels).size, `label widths ${m.labels} at ${width}`).toBe(1);
    expect(m.wrapped, `at ${width}`).toEqual([]);
    expect(m.spill, `at ${width}`).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('world rules opt into independent allied defence', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await page.click('#menu [data-tab="rules"]');
  await expect(page.locator('[data-rule="allies:false"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-rule="allies:true"]');
  await page.click('#menu [data-tab="play"]');
  await page.click('[data-map="spawn:center"]');
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120000 });
  expect(await page.evaluate('__dbg.G.rules.allies')).toBe(true);
  expect(await page.evaluate('__dbg.BLD.filter(b=>b.alive&&b.def.key==="cc").length')).toBe(2);
  expect(errors).toEqual([]);
});

test('sandbox clock: configure independent phases and start on that clock', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await page.click('[data-map="size:small"]');
  await page.click('[data-map="spawn:center"]');
  await page.click('#menu [data-tab="rules"]');
  await expect(page.locator('[data-rule="firstWave:120"]')).toBeVisible();
  await page.click('[data-rule="dayCycle:true"]');
  await expect(page.locator('[data-rule="firstWave:120"]')).toHaveCount(0);
  const day = page.getByRole('spinbutton', { name: /白天秒数/ });
  const night = page.getByRole('spinbutton', { name: /夜晚秒数/ });
  await expect(day).toHaveValue('180');
  await expect(night).toHaveValue('60');
  await day.fill('91');
  await day.press('Tab');
  await night.fill('47');
  await night.press('Tab');
  await page.click('#menu [data-tab="play"]');
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120_000 });
  expect(await page.evaluate('__dbg.G.rules.dayCycle')).toEqual({ day: 91, night: 47 });
  expect(await page.evaluate('__dbg.G.nextWave')).toBe(91);
  await page.keyboard.press('Escape');
  const menu = page.locator('#game-menu');
  await menu.locator('[data-act="slots"]').click();
  await expect(menu.locator('.sheet-sub')).toContainText('沙盒');
  const slot = menu.locator('[data-slot="1"]');
  await slot.locator('[data-act="save"]').click();
  await expect(slot.locator('[data-act="load"]')).toBeEnabled({ timeout: 20_000 });
  await page.keyboard.press('Escape');
  await menu.locator('[data-act="quit"]').click();
  await menu.locator('[data-act="confirm-quit"]').click();
  await expect(page.locator('#b-load')).toContainText('继续沙盒');
  await page.click('#menu [data-tab="rules"]');
  await page.click('[data-rule="dayCycle:false"]');
  await expect(page.locator('#b-load')).toBeHidden();
  await page.click('[data-rule="dayCycle:true"]');
  await expect(page.locator('#b-load')).toBeVisible();
  await page.click('#b-load');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120_000 });
  expect(await page.evaluate('__dbg.G.rules.dayCycle')).toEqual({ day: 91, night: 47 });
  expect(errors).toEqual([]);
});
