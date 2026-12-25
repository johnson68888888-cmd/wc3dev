// Fetches the icon atlases ahead of need while the launcher idles: the first panel that shows an icon has it at once.
import { hiDpi } from '../ui-zoom.ts';
import { sheets } from './art.ts';

/** Held for the life of the page, so the browser keeps them. */
const kept: HTMLImageElement[] = [];

/** One atlas after the other, behind whatever else is loading. */
export async function warmIcons(): Promise<void> {
  for (const src of sheets(hiDpi.value)) {
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = src;
    kept.push(img);
    await img.decode();
  }
}
