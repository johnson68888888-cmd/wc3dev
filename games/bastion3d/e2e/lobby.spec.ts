// Lobby: map settings in the start menu preview the layout and the game starts on the picked map; the end screen
// can go back to the lobby.
import { expect, test } from '@playwright/test';
import { openGame, watchErrors } from '../../../e2e-utils.ts';

test('lobby: pick size, water, relief, biome, weather and seed; preview; start builds that map', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  const preview = page.locator('#map-preview');
  await expect(preview).toHaveAttribute('data-n', '192', { timeout: 60_000 });
  for (const k of ['size:small', 'water:lakes', 'relief:highland', 'biome:snow', 'weather:rain']) {
    await page.click(`[data-map="${k}"]`);
    await expect(page.locator(`[data-map="${k}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.fill('#map-seed', '42');
  await page.press('#map-seed', 'Enter');
  await expect(preview).toHaveAttribute('data-n', '144', { timeout: 60_000 });
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120_000 });
  const map = {
    seed: 42,
    size: 'small',
    water: 'lakes',
    relief: 'highland',
    biome: 'snow',
    weather: 'rain',
    fog: 'on',
  };
  expect(await page.evaluate('__dbg.G.map')).toEqual(map);
  // the end screen: 换地图 goes back to the lobby, which keeps the picked map
  await page.evaluate('__dbg.gameOver(false)');
  await expect(page.locator('#end')).toHaveAttribute('open', '', { timeout: 20_000 });
  await page.click('#b-other');
  await expect(page.locator('#menu')).toHaveAttribute('open', '');
  await expect(page.locator('#map-seed')).toHaveValue('42');
  await page.click('#b-roll');
  await expect(page.locator('#map-seed')).not.toHaveValue('42');
  expect(errors).toEqual([]);
});

/** Menu layout facts: label widths, labels past one line, fold summary fonts, elements outside the sheet. */
function menuLayout(): { labels: number[]; wrapped: string[]; folds: string[]; spill: string[] } {
  const box = (e: Element): DOMRect => e.getBoundingClientRect();
  const labels = [...document.querySelectorAll('#menu .seed > span, #menu .pick > legend')];
  const sheet = box(document.querySelector('#menu .sheet') as Element);
  return {
    labels: labels.map((e) => Math.round(box(e).width)),
    wrapped: labels
      .filter((e) => box(e).height > 2 * Number.parseFloat(getComputedStyle(e).fontSize))
      .map((e) => e.textContent ?? ''),
    folds: [...document.querySelectorAll('#menu details')].map(
      (d) => `${d.classList.contains('fold')} ${getComputedStyle(d.querySelector('summary') as Element).fontSize}`,
    ),
    spill: [...document.querySelectorAll('#menu .sheet *')]
      .filter((e) => box(e).width > 0 && (box(e).left < sheet.left || box(e).right > sheet.right))
      .map((e) => e.id || e.className || e.tagName),
  };
}

test('lobby layout: one-line aligned labels, one fold style, one primary button, nothing spills', async ({ page }) => {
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
    expect(new Set(m.folds), `at ${width}`).toEqual(new Set([m.folds[0]]));
    expect(m.folds[0]).toMatch(/^true /);
    expect(m.spill, `at ${width}`).toEqual([]);
  }
  expect(errors).toEqual([]);
});
