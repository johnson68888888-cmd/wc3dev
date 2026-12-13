// The castle painting behind the launcher and the loading screen, in 1× and 2× art: the browser picks the one that
// matches the real pixel density (srcset by width), so 4K and 200 % scaling get the sharp copy.
import type { JSX } from 'preact';
import bg1 from '../assets/loading-bg.webp';
import bg2 from '../assets/loading-bg-2x.webp';

const SRCSET = `${bg1} 1280w, ${bg2} 2560w`;

export function CastleBg({ cls }: { cls: string }): JSX.Element {
  return <img class={cls} src={bg1} srcset={SRCSET} sizes="100vw" alt="" aria-hidden="true" />;
}

let warm = false;
/** Warms the image cache while the launcher is open so the loading screen has no blank first frame. */
export function preloadCastle(): void {
  if (warm || typeof Image === 'undefined') return;
  warm = true;
  const img = new Image();
  img.sizes = '100vw';
  img.srcset = SRCSET;
}
