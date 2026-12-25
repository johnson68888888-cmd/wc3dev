// How large the target of each control is, measured by where the page answers the pointer (style/reach.css).
import type { Page } from '@playwright/test';
import { add, type Ctl } from './ui-audit.ts';

/** Screen pixels the target of a control measures at least each way, at 1600 × 900 (a fifth more at 1080p). */
const LEAST = 20;
/** Controls whose target (what answers the pointer, wider than what is drawn) is smaller than LEAST. */
export async function targets(page: Page, screen: string, cs: readonly Ctl[]): Promise<void> {
  const small = await page.evaluate((n) => {
    const size = (e: Element, x: number, y: number, dx: number, dy: number): number => {
      let k = 0;
      while (k < 60 && e.contains(document.elementFromPoint(x + dx * k, y + dy * k))) k++;
      return k;
    };
    return Array.from({ length: n }, (_, i) => {
      const e = document.querySelector(`[data-audit="${i}"]`);
      if (!e) return [99, 99];
      const r = e.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      return [size(e, x, y, 1, 0) + size(e, x, y, -1, 0) - 1, size(e, x, y, 0, 1) + size(e, x, y, 0, -1) - 1];
    });
  }, cs.length);
  for (const [i, [w, h]] of small.entries())
    if (w > 0 && Math.min(w, h) < LEAST) add(screen, 'small-target', `${cs[i].name} ${w}×${h}`);
}
