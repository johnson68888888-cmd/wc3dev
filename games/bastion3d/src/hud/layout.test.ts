// HUD numbers in data/view.ts that must agree with the stylesheet: tooltip room, minimap size.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { HUD } from '../data/view.ts';

const css = readFileSync(new URL('../style/bottom.css', import.meta.url), 'utf8');

function px(selector: string, prop: string): number {
  const block = css.slice(css.indexOf(`${selector} {`));
  const m = new RegExp(`\\n\\s*${prop}: (\\d+)px;`).exec(block.slice(0, block.indexOf('}')));
  if (!m) throw new Error(`${selector} has no ${prop} in px`);
  return Number(m[1]);
}

test('tooltips keep room for their widest box at the right edge', () => {
  expect(HUD.tipRoom).toBeGreaterThanOrEqual(px('#tip', 'max-width') + HUD.tipGap);
});

test('the minimap canvas has one pixel per CSS pixel on desktop', () => {
  expect(px('#mini', 'width')).toBe(HUD.miniPx);
  expect(px('#mini', 'height')).toBe(HUD.miniPx);
});
