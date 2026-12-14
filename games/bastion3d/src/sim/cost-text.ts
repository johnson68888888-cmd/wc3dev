// Cost formatting shared by HUD text and command rejection reasons.
import type { Cost } from '../data/buildings.ts';

/** '40金 20木', long: '40 金 20 木'; '免费' when nothing is due. */
export function costText(d: Cost, long = false): string {
  const p: string[] = [];
  if (d.gold) p.push(d.gold + (long ? ' 金' : '金'));
  if (d.wood) p.push(d.wood + (long ? ' 木' : '木'));
  return p.join(' ') || '免费';
}
