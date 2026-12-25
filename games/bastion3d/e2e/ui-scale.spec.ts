// The interface holds together at every 界面缩放, window shape and language: whatever is selected, no control of the HUD
// overlaps another, is cut off or leaves the window, and the resource strip stays clear of the wave plaque.
import { expect, test } from '@playwright/test';
import { UI_SCALES } from '../src/data/settings.ts';
import { findings, layout } from './ui-audit.ts';
import { PICKS, select, stage } from './ui-scenes.ts';
import { open } from './view.ts';

const SIZES = [
  [1366, 768],
  [1920, 1080],
  [1280, 1024],
  [3440, 1440],
] as const;

for (const lang of ['zh', 'en'])
  for (const { key: uiScale } of UI_SCALES)
    test(`every console at interface size ${uiScale} (${lang})`, async ({ page }) => {
      findings.length = 0;
      await page.addInitScript(
        ([lang, prefs]) => {
          localStorage.setItem('wc3dev.lang', lang);
          localStorage.setItem('bastion3d.prefs', prefs);
        },
        [lang, JSON.stringify({ uiScale })] as const,
      );
      const errors = await open(page, (s) => page.click(s));
      await stage(page);
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        for (const [name, pick, buildings] of PICKS) {
          await select(page, pick, buildings);
          await layout(page, `${name} at ${width}×${height}`, '#hud');
        }
        const [badge, plaque] = await Promise.all(['#c-weather', '#c-wave'].map((s) => page.locator(s).boundingBox()));
        expect((badge?.x ?? 0) + (badge?.width ?? 0), `weather at ${width}×${height}`).toBeLessThan(plaque?.x ?? 0);
      }
      expect(findings.map((f) => `${f.screen} ${f.kind}: ${f.what}`)).toEqual([]);
      expect(errors).toEqual([]);
    });
